import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CompanySettings, Quote, ServiceOrder } from '../shared/types';
import { formatBRL, formatDateBR, formatNumber } from './format';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateQuotePDF(quote: Quote, company: CompanySettings): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 14;

  // Header Background
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Logo if present
  let textStartX = margin;
  if (company.logo_url) {
    const logoData = await loadImageAsDataUrl(company.logo_url);
    if (logoData) {
      try {
        doc.addImage(logoData, 'PNG', margin, 6, 22, 22);
        textStartX = margin + 26;
      } catch {
        // ignore invalid image
      }
    }
  }

  // Company Info
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(company.name || 'Comunicação Visual', textStartX, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const contactParts = [
    company.document ? `CNPJ/CPF: ${company.document}` : '',
    company.whatsapp ? `WhatsApp: ${company.whatsapp}` : '',
    company.phone ? `Tel: ${company.phone}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactParts) doc.text(contactParts, textStartX, 19);
  if (company.address) doc.text(company.address, textStartX, 24);
  if (company.email) doc.text(company.email, textStartX, 29);

  // Quote Code Badge on Right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(56, 189, 248);
  doc.text(quote.code || 'ORÇAMENTO', pageWidth - margin, 14, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Emissão: ${formatDateBR(quote.quote_date)}`, pageWidth - margin, 21, { align: 'right' });
  doc.text(`Validade: ${formatDateBR(quote.valid_until)}`, pageWidth - margin, 26, { align: 'right' });

  y = 42;

  // Client Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 18, 2, 2, 'FD');

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('DADOS DO CLIENTE', margin + 4, y + 5.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const clientTitle = quote.client?.company_name
    ? `${quote.client.name} (${quote.client.company_name})`
    : quote.client_name_snapshot || 'Cliente Avulso';
  doc.text(clientTitle, margin + 4, y + 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const clientSub = [
    quote.client?.whatsapp ? `WhatsApp: ${quote.client.whatsapp}` : '',
    quote.client?.document ? `Doc: ${quote.client.document}` : '',
    quote.client?.address ? quote.client.address : '',
  ]
    .filter(Boolean)
    .join('  •  ');
  if (clientSub) doc.text(clientSub, margin + 4, y + 15.5);

  y += 24;

  // Items Table (NEVER show cost or profit!)
  const tableBody = quote.items.map((item, idx) => {
    const descLines: string[] = [];
    descLines.push(item.name + (item.variation_label ? ` — ${item.variation_label}` : ''));
    if (item.sell_by_measure) {
      descLines.push(
        `Medidas: ${item.width_cm} x ${item.height_cm} cm (${formatNumber(item.area_m2)} m²/pç | ${formatNumber(item.total_area_m2)} m² total)`
      );
    }
    if (item.finishes && item.finishes.length > 0) {
      const finText = item.finishes
        .map((f) => `${f.finish_name} (${f.qty_per_piece}/pç)`)
        .join(', ');
      descLines.push(`Acabamentos: ${finText}`);
    }

    const unitSale = item.qty > 0 ? item.total_price / item.qty : item.unit_price;

    return [
      String(idx + 1),
      descLines.join('\n'),
      String(item.qty),
      formatBRL(unitSale),
      formatBRL(item.total_price),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['#', 'Item / Especificações', 'Qtd', 'Unitário', 'Subtotal']],
    body: tableBody,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 28, halign: 'right' },
      4: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  if (y > 235) {
    doc.addPage();
    y = 16;
  }

  // Totals Box on right
  const summaryWidth = 78;
  const summaryX = pageWidth - margin - summaryWidth;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);

  const summaryLines: { label: string; value: string; bold?: boolean }[] = [
    { label: 'Subtotal dos Itens:', value: formatBRL(quote.subtotal_price) },
  ];
  if (quote.discount_amount > 0) {
    summaryLines.push({ label: 'Desconto:', value: `- ${formatBRL(quote.discount_amount)}` });
  }
  if (quote.shipping_amount > 0) {
    summaryLines.push({ label: 'Frete / Deslocamento:', value: formatBRL(quote.shipping_amount) });
  }
  if (quote.card_fee_amount > 0) {
    summaryLines.push({
      label: `Taxa Maquininha (${quote.card_fee_percent}%):`,
      value: formatBRL(quote.card_fee_amount),
    });
  }
  summaryLines.push({ label: 'TOTAL GERAL:', value: formatBRL(quote.total_price), bold: true });

  const boxHeight = summaryLines.length * 6 + 6;
  doc.roundedRect(summaryX, y, summaryWidth, boxHeight, 2, 2, 'FD');

  let sy = y + 6;
  summaryLines.forEach((line) => {
    doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
    doc.setFontSize(line.bold ? 10 : 8.5);
    doc.setTextColor(line.bold ? 15 : 71, line.bold ? 23 : 85, line.bold ? 42 : 105);
    doc.text(line.label, summaryX + 4, sy);
    doc.text(line.value, summaryX + summaryWidth - 4, sy, { align: 'right' });
    sy += 6;
  });

  // Payment Conditions on left
  const leftWidth = pageWidth - margin * 2 - summaryWidth - 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Condições de Pagamento', margin, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const payText =
    quote.payment_methods && quote.payment_methods.length > 0
      ? quote.payment_methods
          .map((p) => `${p.method}${p.amount > 0 ? `: ${formatBRL(p.amount)}` : ''}`)
          .join(' | ')
      : 'A combinar';
  const payWrapped = doc.splitTextToSize(
    `${payText}${quote.installments > 1 ? ` (${quote.installments}x)` : ''}`,
    leftWidth
  );
  doc.text(payWrapped, margin, y + 11);

  y += Math.max(boxHeight, 24) + 6;

  // Notes & Terms
  if (quote.notes) {
    if (y > 250) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Observações do Pedido', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const notesLines = doc.splitTextToSize(quote.notes, pageWidth - margin * 2);
    doc.text(notesLines, margin, y);
    y += notesLines.length * 4.5 + 4;
  }

  if (company.pdf_terms) {
    if (y > 255) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Termos e Condições', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const termsLines = doc.splitTextToSize(company.pdf_terms, pageWidth - margin * 2);
    doc.text(termsLines, margin, y);
    y += termsLines.length * 4 + 6;
  }

  // Previews / Mockups
  if (quote.previews && quote.previews.length > 0) {
    doc.addPage();
    y = 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Prévias / Mockups de Referência', margin, y);
    y += 8;

    for (const preview of quote.previews) {
      const imgData = await loadImageAsDataUrl(preview.image_url);
      if (!imgData) continue;
      if (y > 200) {
        doc.addPage();
        y = 16;
      }
      try {
        doc.addImage(imgData, 'PNG', margin, y, 120, 75);
        y += 79;
        if (preview.caption) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          doc.text(preview.caption, margin, y);
          y += 8;
        }
      } catch {
        // skip invalid image
      }
    }
  }

  doc.save(`${quote.code || 'orcamento'}.pdf`);
}

/**
 * Generates a framed Half-A4 Service Order (OS) PDF for production — strictly NO financial values!
 */
export async function generateServiceOrderPDF(
  os: ServiceOrder,
  company: CompanySettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const boxX = 12;
  const boxY = 10;
  const boxW = pageWidth - boxX * 2; // 186mm
  const boxH = 134; // Meia folha A4 (A4 height = 297mm, half = 148.5mm)

  // Outer Frame ("Quadro em meia folha A4")
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.5);
  doc.roundedRect(boxX, boxY, boxW, boxH, 2.5, 2.5, 'S');

  // Header inside frame
  const headerH = 22;
  doc.setFillColor(15, 23, 42);
  doc.rect(boxX, boxY, boxW, headerH, 'F');

  let textStartX = boxX + 4;
  if (company.logo_url) {
    const logoData = await loadImageAsDataUrl(company.logo_url);
    if (logoData) {
      try {
        doc.addImage(logoData, 'PNG', boxX + 3.5, boxY + 3, 16, 16);
        textStartX = boxX + 22;
      } catch {
        // ignore invalid logo
      }
    }
  }

  // Company Name & OS Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(company.os_pdf_title || 'ORDEM DE SERVIÇO', textStartX, boxY + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(company.name || 'Comunicação Visual', textStartX, boxY + 15);
  if (company.whatsapp || company.phone) {
    doc.setFontSize(7.5);
    doc.text(`Tel/Whats: ${company.whatsapp || company.phone}`, textStartX, boxY + 19.5);
  }

  // OS Code on Right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(251, 191, 36);
  doc.text(os.os_code, boxX + boxW - 4, boxY + 9.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Orç: ${os.quote_code || '-'} | ${os.status}`, boxX + boxW - 4, boxY + 15, {
    align: 'right',
  });
  if (os.due_date) {
    doc.text(`Entrega: ${formatDateBR(os.due_date)}`, boxX + boxW - 4, boxY + 19.5, {
      align: 'right',
    });
  }

  // Client Strip
  let y = boxY + headerH + 3;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(boxX + 3, y, boxW - 6, 11, 1.5, 1.5, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`CLIENTE: ${os.client_name || 'Cliente Avulso'}`, boxX + 6, y + 7);

  if (company.os_pdf_show_client_contact && company.address) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(company.address, boxX + boxW - 6, y + 7, { align: 'right' });
  }

  y += 14;

  // Items Table (Compact inside half-A4 frame, NO PRICES)
  const tableBody = (os.items || []).map((item, idx) => {
    const specs: string[] = [];
    specs.push(item.name + (item.variation_label ? ` — ${item.variation_label}` : ''));
    if (item.sell_by_measure) {
      specs.push(
        `Medidas: ${item.width_cm} × ${item.height_cm} cm (${formatNumber(item.total_area_m2)} m²)`
      );
    }
    const finishesStr =
      item.finishes && item.finishes.length > 0
        ? item.finishes.map((f) => `${f.finish_name} (${f.qty_per_piece}/pç)`).join(', ')
        : '-';

    return [String(idx + 1), specs.join('\n'), String(item.qty), finishesStr];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: boxX + 3, right: boxX + 3 },
    tableWidth: boxW - 6,
    head: [['#', 'Descrição dos Itens / Medidas', 'Qtd', 'Acabamentos']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: 1.8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42],
      cellPadding: 1.8,
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 46 },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let afterTableY = (doc as any).lastAutoTable.finalY + 3;
  const boxBottom = boxY + boxH - 3;

  if (os.production_notes && afterTableY + 10 < boxBottom) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Obs. Produção:', boxX + 4, afterTableY + 3);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const notesLines = doc.splitTextToSize(os.production_notes, boxW - 30);
    doc.text(notesLines.slice(0, 3), boxX + 26, afterTableY + 3);
    afterTableY += Math.min(notesLines.length, 3) * 3.5 + 3;
  }

  if (company.os_pdf_footer_notes) {
    const footerY = Math.max(afterTableY, boxBottom - 9);
    if (footerY <= boxBottom - 4) {
      doc.setFillColor(254, 243, 199);
      doc.setDrawColor(251, 191, 36);
      doc.roundedRect(boxX + 3, boxBottom - 8, boxW - 6, 6.5, 1, 1, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(146, 64, 14);
      doc.text(company.os_pdf_footer_notes.slice(0, 110), boxX + 5, boxBottom - 3.8);
    }
  }

  // Dashed cut line at exact Half-A4 mark (148.5mm)
  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([2, 2], 0);
  doc.line(8, 148.5, pageWidth - 8, 148.5);
  doc.setLineDashPattern([], 0);
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('✂ Linha de corte — Meia Folha A4', pageWidth / 2, 152, { align: 'center' });

  if (company.os_pdf_show_previews && os.previews && os.previews.length > 0) {
    doc.addPage();
    let py = 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`Prévias / Referências — ${os.os_code} (${os.client_name})`, 14, py);
    py += 8;

    for (const preview of os.previews) {
      const imgData = await loadImageAsDataUrl(preview.image_url);
      if (!imgData) continue;
      if (py > 200) {
        doc.addPage();
        py = 16;
      }
      try {
        doc.addImage(imgData, 'PNG', 14, py, 120, 75);
        py += 79;
        if (preview.caption) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          doc.text(preview.caption, 14, py);
          py += 8;
        }
      } catch {
        // skip invalid image
      }
    }
  }

  doc.save(`${os.os_code || 'ordem-servico'}.pdf`);
}
