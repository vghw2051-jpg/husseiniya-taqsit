// js/export.js
// تصدير بيانات الزبائن إلى Excel و PDF

const ExportUtil = (function () {

  function buildRows(customers) {
    return customers.map((c) => ({
      'رقم الزبون': c.customer_no,
      'اسم الزبون': c.name,
      'رقم الهاتف': c.phone,
      'العنوان': c.address,
      'اسم السلعة': c.product_name,
      'المبلغ الكلي': c.total_amount,
      'المدفوع حتى الآن': c.paid_amount,
      'المتبقي': c.remaining_amount,
      'آخر دفعة': c.last_payment_date || '-',
    }));
  }

  function toExcel(customers, filename = 'زبائن-جمعية-الحسين') {
    if (typeof XLSX === 'undefined') {
      alert('تعذّر تحميل مكتبة تصدير Excel. تحقق من الاتصال بالإنترنت.');
      return;
    }
    const rows = buildRows(customers);
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 12 }, { wch: 20 }, { wch: 14 }, { wch: 20 },
      { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'الزبائن');
    XLSX.writeFile(wb, filename + '.xlsx');
  }

  function toPdf(customers, filename = 'زبائن-جمعية-الحسين') {
    if (typeof window.jspdf === 'undefined') {
      alert('تعذّر تحميل مكتبة تصدير PDF. تحقق من الاتصال بالإنترنت.');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });

    doc.setFontSize(14);
    doc.text('Jamiyat Al-Hussein - Installments Report', 14, 14);

    const head = [['No.', 'Name', 'Phone', 'Address', 'Item', 'Total', 'Paid', 'Remaining']];
    const body = customers.map((c) => [
      c.customer_no, c.name, c.phone, c.address, c.product_name,
      Number(c.total_amount).toLocaleString(),
      Number(c.paid_amount).toLocaleString(),
      Number(c.remaining_amount).toLocaleString(),
    ]);

    doc.autoTable({
      head, body,
      startY: 20,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [11, 37, 69] },
    });

    doc.save(filename + '.pdf');
  }

  return { toExcel, toPdf };
})();
