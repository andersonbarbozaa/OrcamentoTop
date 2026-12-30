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
 * Generates an A4 Service Order (OS) PDF for production — strictly NO financial values!
 */
export async function generateServiceOrderPDF(
  os: ServiceOrder,
  company: CompanySettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 14;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 30, 'F');

  let textStartX = margin;
  if (company.logo_url) {
    const logoData = await loadImageAsDataUrl(company.logo_url);
    if (logoData) {
      try {
        doc.addImage(logoData, 'PNG', margin, 5, 20, 20);
        textStartX = margin + 24;
      } catch {
        // ignore invalid logo
      }
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(company.os_pdf_title || 'ORDEM DE SERVIÇO / PRODUÇÃO', textStartX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(company.name || 'Comunicação Visual', textStartX, 18);
  if (company.whatsapp || company.phone) {
    doc.text(
      `Contato Produção: ${company.whatsapp || company.phone}`,
      textStartX,
      23.5
    );
  }

  // OS Code on Right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(251, 191, 36); // amber-400
  doc.text(os.os_code, pageWidth - margin, 12, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Ref. Orçamento: ${os.quote_code || '-'}`, pageWidth - margin, 18.5, { align: 'right' });
  doc.text(`Status: ${os.status}`, pageWidth - margin, 24, { align: 'right' });

  y = 38;

  // Client / Due Date box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 16, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Cliente: ${os.client_name || 'Cliente Avulso'}`, margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const subParts: string[] = [];
  if (os.due_date) subParts.push(`Entrega Prevista: ${formatDateBR(os.due_date)}`);
  if (company.os_pdf_show_client_contact && company.address) {
    subParts.push(`Empresa: ${company.address}`);
  }
  doc.text(subParts.join('  •  ') || 'Ficha técnica de produção (sem valores financeiros)', margin + 4, y + 12.5);

  y += 22;

  // Items Table (NO PRICES)
  const tableBody = (os.items || []).map((item, idx) => {
    const specs: string[] = [];
    specs.push(item.name + (item.variation_label ? ` — ${item.variation_label}` : ''));
    if (item.sell_by_measure) {
      specs.push(
        `Medidas: ${item.width_cm} x ${item.height_cm} cm (${formatNumber(item.area_m2)} m²/pç | ${formatNumber(item.total_area_m2)} m² total)`
      );
    }
    const finishesStr =
      item.finishes && item.finishes.length > 0
        ? item.finishes
            .map((f) => `${f.finish_name} (${f.qty_per_piece}/pç = ${f.total_qty} total)`)
            .join('\n')
        : '-';

    return [String(idx + 1), specs.join('\n'), String(item.qty), finishesStr];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['#', 'Item / Medidas / Especificações', 'Qtd', 'Acabamentos']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [15, 23, 42],
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 55 },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  if (os.production_notes) {
    if (y > 245) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Observações de Produção', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const lines = doc.splitTextToSize(os.production_notes, pageWidth - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 5;
  }

  if (company.os_pdf_footer_notes) {
    if (y > 255) {
      doc.addPage();
      y = 16;
    }
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(251, 191, 36);
    const footerLines = doc.splitTextToSize(company.os_pdf_footer_notes, pageWidth - margin * 2 - 8);
    const h = footerLines.length * 4.5 + 8;
    doc.roundedRect(margin, y, pageWidth - margin * 2, h, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    doc.text(footerLines, margin + 4, y + 6);
    y += h + 6;
  }

  if (company.os_pdf_show_previews && os.previews && os.previews.length > 0) {
    doc.addPage();
    y = 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Prévias / Referências de Produção', margin, y);
    y += 8;

    for (const preview of os.previews) {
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

  doc.save(`${os.os_code || 'ordem-servico'}.pdf`);
}
