import { jsPDF } from 'jspdf';
import type { SavedAssessmentResult } from '../types.ts';

export function downloadAssessmentPdf(result: SavedAssessmentResult): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentW = pageW - margin * 2;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 54) {
      doc.addPage();
      y = 48;
    }
  };

  // Header Banner
  doc.setFillColor(36, 21, 47);
  doc.rect(0, 0, pageW, 96, 'F');
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(1.5);
  doc.line(margin, 86, pageW - margin, 86);

  doc.setTextColor(212, 175, 55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('ATMIYA AYURVEDA  •  WELLNESS ASSESSMENT REPORT', margin, 34);

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text(result.assessmentTitle, margin, 62);

  y = 120;

  // Date & User Metadata
  const dateStr = new Date(result.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  doc.setFillColor(247, 243, 234);
  doc.roundedRect(margin, y, contentW, 74, 8, 8, 'F');

  doc.setTextColor(57, 36, 72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Participant: ${result.participant.name || result.userName}`, margin + 14, y + 22);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 52, 95);
  doc.text(`Recorded: ${dateStr}`, margin + 14, y + 40);
  if (result.userEmail) {
    doc.text(`Account Email: ${result.userEmail}`, margin + 14, y + 57);
  } else if (result.participant.location) {
    doc.text(`Location: ${result.participant.location}`, margin + 14, y + 57);
  }

  const rightCol = pageW / 2 + 12;
  if (result.participant.dob) doc.text(`DOB: ${result.participant.dob}`, rightCol, y + 22);
  if (result.participant.age) doc.text(`Age: ${result.participant.age}`, rightCol, y + 22);
  if (result.participant.gender) doc.text(`Gender: ${result.participant.gender}`, rightCol, y + 40);
  if (result.participant.allergies) doc.text(`Allergies: ${result.participant.allergies}`, rightCol, y + 57);

  y += 96;

  if (result.participant.notes) {
    ensureSpace(48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(57, 36, 72);
    doc.text('Participant Notes:', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 50, 70);
    const noteLines = doc.splitTextToSize(result.participant.notes, contentW);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 13 + 12;
  }

  // Standard Section Scores
  if (result.standardScores && result.standardScores.length > 0) {
    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(57, 36, 72);
    doc.text('Section Wellness Breakdown', margin, y);
    y += 18;

    result.standardScores.forEach((row) => {
      ensureSpace(44);
      doc.setFillColor(255, 252, 245);
      doc.setDrawColor(232, 223, 208);
      doc.roundedRect(margin, y, contentW, 34, 6, 6, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(48, 36, 56);
      doc.text(row.title, margin + 12, y + 21);

      doc.setTextColor(57, 36, 72);
      doc.text(`${row.score}%  (${row.label})`, pageW - margin - 12, y + 21, { align: 'right' });

      y += 42;
    });
  }

  // Ayurvedic Report Breakdown
  if (result.ayurvedicReport) {
    const ar = result.ayurvedicReport;
    ensureSpace(120);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(57, 36, 72);
    doc.text('Classical Ayurvedic Profile', margin, y);
    y += 18;

    const blocks = [
      `Prakriti Tendency: ${ar.prakritiType} (Vata ${ar.vataPct}% | Pitta ${ar.pittaPct}% | Kapha ${ar.kaphaPct}%)`,
      `Agni (Digestive Fire): ${ar.agniType}`,
      `Ojas (Vitality Reserve): ${ar.ojasStatus} (${ar.ojasPresent}/${ar.ojasTotal} signs)`,
    ];

    blocks.forEach((line) => {
      ensureSpace(34);
      doc.setFillColor(255, 252, 245);
      doc.setDrawColor(232, 223, 208);
      doc.roundedRect(margin, y, contentW, 28, 6, 6, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(48, 36, 56);
      doc.text(line, margin + 12, y + 18);
      y += 36;
    });

    if (ar.saraRows.length > 0) {
      ensureSpace(40);
      y += 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(57, 36, 72);
      doc.text('Dhatu Sara Tissue Evaluation', margin, y);
      y += 16;

      ar.saraRows.forEach((sr) => {
        ensureSpace(28);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(48, 36, 56);
        doc.text(`${sr.group}`, margin + 8, y);
        doc.text(`${sr.present}/${sr.total} (${sr.pct}%) — ${sr.grade}`, pageW - margin - 8, y, {
          align: 'right',
        });
        doc.setDrawColor(232, 223, 208);
        doc.line(margin, y + 6, pageW - margin, y + 6);
        y += 20;
      });
    }
  }

  // Disclaimer Footer
  ensureSpace(50);
  y += 14;
  doc.setDrawColor(212, 175, 55);
  doc.line(margin, y, pageW - margin, y);
  y += 16;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(110, 95, 125);
  const discLines = doc.splitTextToSize(
    'Indicative self-reflection only. Final clinical interpretation and personalised Ayurvedic formulation guidance should always be reviewed by a qualified Vaidya at Atmiya Ayurveda.',
    contentW,
  );
  doc.text(discLines, margin, y);

  const safeName = (result.participant.name || result.userName || 'participant')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const dateTag = result.createdAt.slice(0, 10);
  doc.save(`Atmiya_${result.assessmentId}_${safeName || 'report'}_${dateTag}.pdf`);
}
