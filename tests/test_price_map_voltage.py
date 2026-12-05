"""Voltage regressions; synthetic XLSX cells only, no live fetches or published data."""
import io
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'pipeline'))
from build_price_map import catalog, reference_node, voltage_fields

NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
TARGET = '06TEST-400'


def workbook(voltage):
    """Build just the two XLSX members the actual catalog reader consumes."""
    strings = ET.Element('sst', xmlns=NS)
    sheet = ET.Element('worksheet', xmlns=NS)
    rows = ET.SubElement(sheet, 'sheetData')
    texts = []

    def row(index, values):
        entry = ET.SubElement(rows, 'row', r=str(index))
        for column, value in values.items():
            texts.append(value)
            ET.SubElement(ET.SubElement(strings, 'si'), 't').text = value
            cell = ET.SubElement(entry, 'c', r=f'{column}{index}', t='s')
            ET.SubElement(cell, 'v').text = str(len(texts) - 1)

    row(1, {'A': 'Catálogo de prueba'})
    row(2, {'D': 'CLAVE', 'O': 'CLAVE DE ENTIDAD FEDERATIVA (INEGI)', 'R': 'MUNICIPIO (INEGI)'})
    for i in range(100):
        values = {'A': 'SIN', 'C': 'MONTERREY', 'D': TARGET if i == 0 else f'06T{i:03}-400',
                  'E': 'Nodo de prueba', 'F': '400', 'O': '19', 'P': 'NUEVO LEON',
                  'Q': '039', 'R': 'MONTERREY'}
        if i == 0:
            if voltage is None:
                del values['F']
            else:
                values['F'] = voltage
        row(i + 3, values)
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w') as archive:
        archive.writestr('xl/sharedStrings.xml', ET.tostring(strings))
        archive.writestr('xl/worksheets/sheet1.xml', ET.tostring(sheet))
    return buffer.getvalue()


class VoltageTests(unittest.TestCase):
    def test_compound_cell_no_longer_aborts_catalog(self):
        nodes = catalog(workbook('400/230'))
        self.assertEqual(len(nodes), 100)
        node = nodes[TARGET]
        self.assertEqual(node['voltage_raw'], '400/230')
        self.assertEqual(node['voltage_levels'], [400, 230])
        self.assertIsNone(node['voltage'])
        self.assertEqual(node['state_code'], '19')
        self.assertEqual(node['municipality_code'], '039')

    def test_single_voltage_keeps_legacy_scalar(self):
        node = catalog(workbook('400'))[TARGET]
        self.assertEqual(node['voltage'], 400)
        self.assertEqual(node['voltage_raw'], '400')
        self.assertEqual(node['voltage_levels'], [400])

    def test_order_whitespace_decimals_and_duplicates(self):
        for raw, expected in [(' 230 / 400 ', [230, 400]), ('13.8/115', [13.8, 115]),
                              ('400/400.0/230', [400, 230]), ('4e2', [400])]:
            with self.subTest(raw=raw):
                fields = voltage_fields(raw)
                self.assertEqual(fields['voltage_raw'], raw)
                self.assertEqual(fields['voltage_levels'], expected)
                self.assertEqual(fields['voltage'], expected[0] if len(expected) == 1 else None)

    def test_empty_or_absent_cell_is_unknown_not_zero(self):
        for raw in ['', '  ', None]:
            with self.subTest(raw=raw):
                node = catalog(workbook(raw))[TARGET]
                self.assertEqual(node['voltage_raw'], '' if raw is None else raw)
                self.assertEqual(node['voltage_levels'], [])
                self.assertIsNone(node['voltage'])

    def test_invalid_cell_rejects_catalog_with_node_context(self):
        for raw in ['400/', '/230', '400//230', 'N/D', '400-230', 'NaN', 'Infinity',
                    '-400', '0', '400/0', '1e999']:
            with self.subTest(raw=raw):
                with self.assertRaisesRegex(ValueError, TARGET):
                    catalog(workbook(raw))

    def test_reference_node_checks_membership_and_preserves_metadata_and_prices(self):
        for raw in ['400', '230/400']:
            with self.subTest(raw=raw):
                node = catalog(workbook(raw))[TARGET]
                node['pml'] = [-25.5] + [100 + hour for hour in range(1, 24)]
                result = reference_node(node)
                for field in ['id', 'name', 'municipality', 'state', 'voltage', 'voltage_raw', 'voltage_levels']:
                    self.assertEqual(result[field], node[field])
                self.assertEqual([row['hour'] for row in result['series']], list(range(1, 25)))
                self.assertEqual([row['value'] for row in result['series']], node['pml'])
                if raw == '230/400':
                    self.assertIsNone(result['voltage'])
        for raw in ['230', '']:
            with self.subTest(raw=raw):
                node = catalog(workbook(raw))[TARGET]
                node['pml'] = [10] * 24
                with self.assertRaisesRegex(ValueError, '400 kV'):
                    reference_node(node)


if __name__ == '__main__':
    unittest.main()
