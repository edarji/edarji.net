"""Responsabilidad de PML y propagación de fallos, con evidencia guardada y sin red."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'pipeline'))
import fetch_official as official
import build_price_map as price_map

RAW = ROOT / 'pipeline/raw/20260927T171100Z'
MAP = ROOT / 'pipeline/map-source'


class PipelineOwnershipTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(dir=ROOT / 'tests')
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.target = self.root / 'mem-monitor/data/monitor.json'
        self.target.parent.mkdir(parents=True)
        (self.root / 'pipeline').mkdir()
        self.snapshot = json.loads((ROOT / 'tests/fixtures/monitor.json').read_text())
        self.calls = []

    def official_fetch(self, url, form=None):
        self.calls.append(url)
        if url == official.DEMAND_URL:
            return (RAW / 'demand.html').read_bytes()
        if url == official.GEN_URL:
            return (RAW / ('generation-page.html' if form is None else 'generation.csv')).read_bytes()
        if url.startswith(official.PML_BASE):
            return (RAW / 'pml.json').read_bytes()
        raise AssertionError(f'Consulta no prevista: {url}')

    def run_official(self, skip=True, get=None):
        payload = json.loads((RAW / 'pml.json').read_text())
        operation = payload['Resultados'][0]['Valores'][0]['fecha']
        nodes = ','.join(row['clv_nodo'] for row in payload['Resultados'])
        argv = ['fetch_official.py', '--output', str(self.target), '--date', operation, '--nodes', nodes]
        if skip:
            argv.append('--skip-pml')
        with patch.object(official, 'ROOT', self.root), patch.object(sys, 'argv', argv), \
                patch.object(official, 'fetch', side_effect=get or self.official_fetch), redirect_stdout(io.StringIO()):
            return official.main()

    def run_map(self, wrong_report=False):
        def get(url, form=None):
            self.calls.append(url)
            if url == price_map.CATALOG_URL:
                return (MAP / 'catalog-page.html').read_bytes()
            if url.endswith('.xlsx'):
                return (MAP / 'catalog.xlsx').read_bytes()
            if url == price_map.REPORT_URL:
                return (MAP / 'report-page.html').read_bytes()
            raise AssertionError(f'Consulta no prevista: {url}')

        def report(html, system, day):
            return (MAP / f'{"BCA" if wrong_report else system}.zip').read_bytes()

        # La cartografía ya existe en la publicación; este caso prueba la descarga de precios.
        (self.target.parent / 'mexico-states.json').write_text('{}')
        with patch.object(price_map, 'ROOT', self.root), patch.object(price_map, 'fetch', side_effect=get), \
                patch.object(price_map, 'download_report', side_effect=report), redirect_stdout(io.StringIO()):
            price_map.main()

    def test_skip_preserves_pml_errors_period_and_timestamps_without_requesting_it(self):
        self.snapshot['pml'].update(status='stale', error='Fallo anterior conservado')
        self.target.write_text(json.dumps(self.snapshot))
        self.assertEqual(self.run_official(), 0)
        result = json.loads(self.target.read_text())
        self.assertEqual(result['pml'], self.snapshot['pml'])
        self.assertNotEqual(result['generated_at'], result['pml']['fetched_at'])
        self.assertFalse(any(url.startswith(official.PML_BASE) for url in self.calls))
        self.assertEqual(list((self.root / 'pipeline/raw').glob('*/pml.json')), [])

    def test_map_owns_fresh_pml_and_uses_the_same_validated_publication(self):
        self.assertEqual(self.run_official(), 0)
        before = json.loads(self.target.read_text())
        self.assertEqual(before['pml']['status'], 'unavailable')
        for field in ('period', 'fetched_at', 'last_attempt_at'):
            self.assertIsNone(before['pml'][field])
        self.assertEqual(before['pml']['nodes'], [])
        self.run_map()
        after = json.loads(self.target.read_text())
        mapa = json.loads((self.target.parent / 'price-map.json').read_text())
        pml = after['pml']
        self.assertEqual(pml['status'], 'official')
        self.assertIsNone(pml['error'])
        self.assertEqual(pml['period'], mapa['date'])
        self.assertEqual(pml['fetched_at'], mapa['fetched_at'])
        self.assertEqual(pml['last_attempt_at'], mapa['fetched_at'])
        self.assertEqual(pml['source']['url'], price_map.REPORT_URL)
        self.assertEqual({r['system'] for r in mapa['reports']}, {'SIN', 'BCA', 'BCS'})
        nodes = {r['id']: r for r in mapa['nodes']}
        for ref in pml['nodes']:
            self.assertEqual([r['value'] for r in ref['series']], nodes[ref['id']]['pml'])
        for key in ('demand', 'generation'):
            self.assertEqual(after[key], before[key])
        self.assertFalse(any(url.startswith(official.PML_BASE) for url in self.calls))

    def test_default_cli_still_requests_pml_and_fails_when_it_is_invalid(self):
        def invalid_pml(url, form=None):
            if url.startswith(official.PML_BASE):
                self.calls.append(url)
                return b'{}'
            return self.official_fetch(url, form)

        self.assertEqual(self.run_official(skip=False, get=invalid_pml), 1)
        result = json.loads(self.target.read_text())
        self.assertEqual(result['pml']['status'], 'unavailable')
        self.assertTrue(all(result[k]['status'] == 'official' for k in ('demand', 'generation')))
        self.assertTrue(any(url.startswith(official.PML_BASE) for url in self.calls))
        self.assertEqual(self.run_official(skip=False), 0)
        self.assertEqual(json.loads(self.target.read_text())['pml']['status'], 'official')

    def test_skip_does_not_hide_demand_or_generation_failures(self):
        for key, failed_url in [('demand', official.DEMAND_URL), ('generation', official.GEN_URL)]:
            with self.subTest(module=key):
                self.target.write_text(json.dumps(self.snapshot))

                def failed(url, form=None):
                    if url == failed_url:
                        raise subprocess.CalledProcessError(22, 'curl')
                    return self.official_fetch(url, form)

                self.assertEqual(self.run_official(get=failed), 1)
                result = json.loads(self.target.read_text())
                self.assertEqual(result[key]['status'], 'stale')
                self.assertEqual(result[key]['fetched_at'], self.snapshot[key]['fetched_at'])
                self.assertIsNotNone(result[key]['error'])
                self.assertEqual(result['pml'], self.snapshot['pml'])
                other = 'generation' if key == 'demand' else 'demand'
                self.assertEqual(result[other]['status'], 'official')

    def test_invalid_map_report_fails_without_refreshing_pml_or_replacing_the_map(self):
        self.target.write_text(json.dumps(self.snapshot))
        self.assertEqual(self.run_official(), 0)
        old_pml = json.loads(self.target.read_text())['pml']
        map_path = self.target.parent / 'price-map.json'
        map_path.write_text('{"previous": true}')
        with self.assertRaisesRegex(ValueError, 'Reporte inesperado'):
            self.run_map(wrong_report=True)
        self.assertEqual(json.loads(self.target.read_text())['pml'], old_pml)
        self.assertEqual(map_path.read_text(), '{"previous": true}')

    def test_workflow_keeps_every_owner_in_the_failure_gate(self):
        workflow = (ROOT / '.github/workflows/publish.yml').read_text()
        self.assertIn('run: python pipeline/fetch_official.py --skip-pml', workflow)
        gate = next(line.strip() for line in workflow.splitlines() if 'if: needs.build.outputs.' in line)
        for owner in ('official', 'map', 'weekly'):
            self.assertIn(f"needs.build.outputs.{owner} == 'failure'", gate)
        self.assertIn('exit 1', workflow.split(gate, 1)[1])


if __name__ == '__main__':
    unittest.main()
