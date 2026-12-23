import os
from typing import List, Dict, Any, Union
import pandas as pd
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from backend.config import EXPORT_DIR

def export_transactions_to_excel(transactions: List[Union[Dict[str, Any], Any]], output_filename: str) -> str:
    """
    إنشاء وتنسيق ملف الإكسيل المحاسبي التنفيذي بصيغة احترافية مطابقة للمواصفات الحكومية المصرية
    مع صفحتين: ملخص الوحدات الحسابية وتفاصيل كافة التحويلات.
    """
    if not transactions:
        raise ValueError("قائمة العمليات فارغة، لا يمكن تصدير ملف إكسيل فارغ.")

    # Convert to list of dicts if SQLAlchemy objects
    data = []
    for t in transactions:
        if hasattr(t, "__dict__"):
            data.append({
                "page": t.page,
                "date": t.date,
                "gp": t.gp,
                "credit": float(t.credit or 0.0),
                "sender_pdf": t.sender_pdf,
                "excel_name": t.excel_name,
                "moasase_no": str(t.moasase_no),
                "moasase_no_main": str(t.moasase_no_main),
                "note": t.note,
                "source_file": getattr(t, "source_file", ""),
            })
        else:
            data.append({
                "page": t.get("page", 1),
                "date": t.get("date", ""),
                "gp": t.get("gp", ""),
                "credit": float(t.get("credit", 0.0)),
                "sender_pdf": t.get("sender_pdf", ""),
                "excel_name": t.get("excel_name", ""),
                "moasase_no": str(t.get("moasase_no", "")),
                "moasase_no_main": str(t.get("moasase_no_main", "")),
                "note": t.get("note", ""),
                "source_file": t.get("source_file", ""),
            })

    df_all = pd.DataFrame(data)

    # تجميع ملخص الوحدات الحسابية
    grouped_list = []
    for (excel_name, moasase_no), group in df_all.groupby(["excel_name", "moasase_no"], sort=False):
        pages = sorted(group["page"].unique().tolist())
        first_row = group.iloc[0]
        grouped_list.append({
            "sender_pdf": first_row["sender_pdf"],
            "excel_name": excel_name,
            "moasase_no": str(moasase_no),
            "moasase_no_main": str(first_row["moasase_no_main"]),
            "count": len(group),
            "total_credit": group["credit"].sum(),
            "pages_str": ", ".join(map(str, pages)),
            "note": first_row["note"],
        })
    df_grouped = pd.DataFrame(grouped_list)

    wb = openpyxl.Workbook()
    ws1 = wb.active
    ws1.title = "ملخص الوحدات الحسابية"
    ws1.views.sheetView[0].rightToLeft = True

    ws2 = wb.create_sheet(title="تفاصيل كافة التحويلات")
    ws2.views.sheetView[0].rightToLeft = True

    header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")

    zebra_fill = PatternFill(start_color="F2F6F9", end_color="F2F6F9", fill_type="solid")
    white_fill = PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid")
    warn_fill = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
    total_fill = PatternFill(start_color="D9E1F2", end_color="D9E1F2", fill_type="solid")

    regular_font = Font(name="Calibri", size=11, bold=False)
    bold_font = Font(name="Calibri", size=11, bold=True)
    code_font = Font(name="Consolas", size=11, bold=True, color="1F4E78")

    thin_side = Side(style="thin", color="D9D9D9")
    border_cell = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    border_total = Border(
        top=Side(style="thin", color="1F4E78"),
        bottom=Side(style="double", color="1F4E78"),
        left=thin_side,
        right=thin_side,
    )

    # --- الورقة الأولى (الملخص) ---
    headers1 = [
        "م",
        "اسم الوحدة المرسلة (بالـ PDF)",
        "اسم الوحدة المطابق (بالإكسيل)",
        "الكود المؤسسي الفرعي",
        "الكود المؤسسي الرئيسي",
        "عدد التحويلات",
        "إجمالي المبالغ المحولة (ج.م)",
        "أرقام الصفحات",
        "ملاحظات المطابقة",
    ]
    ws1.append(headers1)
    for col in range(1, len(headers1) + 1):
        c = ws1.cell(row=1, column=col)
        c.fill, c.font = header_fill, header_font
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws1.row_dimensions[1].height = 30

    for idx, r in df_grouped.iterrows():
        r_num = idx + 2
        ws1.append([
            idx + 1,
            r["sender_pdf"],
            r["excel_name"],
            r["moasase_no"],
            r["moasase_no_main"],
            r["count"],
            r["total_credit"],
            r["pages_str"],
            r["note"],
        ])
        fill = warn_fill if r["note"] != "تطابق تام" else (zebra_fill if idx % 2 == 1 else white_fill)
        for col in range(1, len(headers1) + 1):
            c = ws1.cell(row=r_num, column=col)
            c.fill, c.border, c.font = fill, border_cell, regular_font
            if col in [1, 6, 8]:
                c.alignment = Alignment(horizontal="center", vertical="center")
            elif col in [4, 5]:
                c.alignment, c.font = Alignment(horizontal="center", vertical="center"), code_font
            elif col == 7:
                c.number_format, c.alignment, c.font = "#,##0.00", Alignment(horizontal="right", vertical="center"), bold_font
            else:
                c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
        ws1.row_dimensions[r_num].height = 22

    tot_r1 = len(df_grouped) + 2
    ws1.append([
        "الإجمالي",
        f"{len(df_grouped)} وحدة حسابية",
        "",
        "",
        "",
        f"=SUM(F2:F{tot_r1-1})",
        f"=SUM(G2:G{tot_r1-1})",
        "",
        "",
    ])
    for col in range(1, len(headers1) + 1):
        c = ws1.cell(row=tot_r1, column=col)
        c.fill, c.font, c.border = total_fill, bold_font, border_total
        c.alignment = Alignment(horizontal="right" if col == 7 else "center", vertical="center")
        if col == 7:
            c.number_format = "#,##0.00"

    for i, w in enumerate([6, 45, 48, 22, 22, 14, 22, 18, 45], 1):
        ws1.column_dimensions[get_column_letter(i)].width = w
    ws1.freeze_panes = "A2"
    ws1.auto_filter.ref = f"A1:I{tot_r1-1}"

    # --- الورقة الثانية (التفاصيل) ---
    headers2 = [
        "م",
        "رقم الصفحة",
        "تاريخ القيد",
        "رقم المدفوعة (GP)",
        "المبلغ المحول (ج.م)",
        "اسم الوحدة المرسلة (بالـ PDF)",
        "اسم الوحدة المطابق (بالإكسيل)",
        "الكود المؤسسي الفرعي",
        "الكود المؤسسي الرئيسي",
        "ملاحظات المطابقة",
    ]
    ws2.append(headers2)
    for col in range(1, len(headers2) + 1):
        c = ws2.cell(row=1, column=col)
        c.fill, c.font = header_fill, header_font
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws2.row_dimensions[1].height = 30

    for idx, r in df_all.iterrows():
        r_num = idx + 2
        ws2.append([
            idx + 1,
            r["page"],
            r["date"],
            r["gp"],
            r["credit"],
            r["sender_pdf"],
            r["excel_name"],
            r["moasase_no"],
            r["moasase_no_main"],
            r["note"],
        ])
        fill = warn_fill if r["note"] != "تطابق تام" else (zebra_fill if idx % 2 == 1 else white_fill)
        for col in range(1, len(headers2) + 1):
            c = ws2.cell(row=r_num, column=col)
            c.fill, c.border, c.font = fill, border_cell, regular_font
            if col in [1, 2, 3, 4]:
                c.alignment = Alignment(horizontal="center", vertical="center")
            elif col in [8, 9]:
                c.alignment, c.font = Alignment(horizontal="center", vertical="center"), code_font
            elif col == 5:
                c.number_format, c.alignment, c.font = "#,##0.00", Alignment(horizontal="right", vertical="center"), bold_font
            else:
                c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
        ws2.row_dimensions[r_num].height = 22

    tot_r2 = len(df_all) + 2
    ws2.append([
        "الإجمالي",
        "",
        "",
        f"{len(df_all)} عملية",
        f"=SUM(E2:E{tot_r2-1})",
        "",
        "",
        "",
        "",
        "",
    ])
    for col in range(1, len(headers2) + 1):
        c = ws2.cell(row=tot_r2, column=col)
        c.fill, c.font, c.border = total_fill, bold_font, border_total
        c.alignment = Alignment(horizontal="right" if col == 5 else "center", vertical="center")
        if col == 5:
            c.number_format = "#,##0.00"

    for i, w in enumerate([6, 12, 14, 22, 22, 45, 48, 22, 22, 45], 1):
        ws2.column_dimensions[get_column_letter(i)].width = w
    ws2.freeze_panes = "A2"
    ws2.auto_filter.ref = f"A1:J{tot_r2-1}"

    export_path = os.path.join(EXPORT_DIR, output_filename)
    wb.save(export_path)
    return export_path

