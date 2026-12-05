import sys
from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'pipeline'))
from build_price_map import download_report

PAGE='''<form><input type="hidden" name="__VIEWSTATE" value="{vs}"/>
<input name="ctl00$ContentPlaceHolder1$txtPeriodo" value="{d}-{d}"/>
<input type="hidden" name="ctl00$ContentPlaceHolder1$hdfStartDateSelected" value="{d}"/>
<input type="hidden" name="ctl00$ContentPlaceHolder1$hdfEndDateSelected" value="{d}"/>
<select><option {sin} value="SIN" MAX_FECHA_DATOS="05/12/2026">SIN</option>
<option {bca} value="BCA" MAX_FECHA_DATOS="06/12/2026">BCA</option></select></form>'''
SEL='selected="selected"'


class ReportDateTests(unittest.TestCase):
    def test_selects_system_before_requesting_day(self):
        calls=[]
        def get(url,fields):
            calls.append(dict(fields))
            if len(calls)==1:return PAGE.format(vs='after-bca',d='06/12/2026',sin='',bca=SEL).encode()
            return b'zip'
        raw=download_report(PAGE.format(vs='initial',d='05/12/2026',sin=SEL,bca=''),'BCA','05/12/2026',get)
        self.assertEqual(raw,b'zip')
        first,second=calls
        self.assertEqual(first['__EVENTTARGET'],'ctl00$ContentPlaceHolder1$ddlSistema')
        self.assertEqual(first['ctl00$ContentPlaceHolder1$ddlSistema'],'BCA')
        self.assertNotIn('ctl00$ContentPlaceHolder1$btnDescargarZIP',first)
        self.assertEqual(second['__VIEWSTATE'],'after-bca')
        self.assertNotIn('__EVENTTARGET',second)
        self.assertEqual(second['ctl00$ContentPlaceHolder1$hdfStartDateSelected'],'05/12/2026')
        self.assertEqual(second['ctl00$ContentPlaceHolder1$txtPeriodo'],'05/12/2026-05/12/2026')

    def test_system_not_selected_fails(self):
        def get(url,fields):return PAGE.format(vs='x',d='05/12/2026',sin=SEL,bca='').encode()
        with self.assertRaises(ValueError):download_report(PAGE.format(vs='i',d='05/12/2026',sin=SEL,bca=''),'BCA','05/12/2026',get)


if __name__=='__main__':unittest.main()
