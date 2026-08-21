import jsPDF from 'jspdf';
import { questionsData } from '../data/questions';
import { Question } from '../types';

export function generateQuestionsPDF(
  customQuestions?: Question[],
  testTitle: string = 'NEET UG COMPLETE QUESTION PAPER & ANSWER KEY',
  customFileName: string = 'NEET_UG_Question_Paper_and_Answer_Key.pdf'
) {
  const list = customQuestions && customQuestions.length > 0 ? customQuestions : questionsData;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  function checkPageBreak(neededHeight: number) {
    if (y + neededHeight > pageHeight - 15) {
      doc.addPage();
      y = 16;
      addPageFooter();
    }
  }

  function addPageFooter() {
    const pageCount = (doc as any).internal.getNumberOfPages();
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `${testTitle} - Page ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  // Cover / Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(testTitle.toUpperCase(), margin, 14);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Total Questions: ${list.length} | Max Marks: ${list.length * 4} | Negative Marking: -1 | Duration: ${list.length === 180 ? '180 Mins' : `${Math.round(list.length * 1)} Mins`}`, margin, 22);

  y = 40;

  // Group questions by subject
  const subjects = ['Physics', 'Chemistry', 'Botany', 'Zoology'] as const;

  subjects.forEach((subj) => {
    const subjQuestions = list.filter((q) => q.subject === subj);
    if (subjQuestions.length === 0) return;

    checkPageBreak(18);

    // Subject Header Box
    doc.setFillColor(30, 41, 59); // slate-800
    doc.roundedRect(margin, y, contentWidth, 10, 2, 2, 'F');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text(`${subj.toUpperCase()} SECTION (${subjQuestions.length} Questions)`, margin + 4, y + 7);

    y += 16;

    subjQuestions.forEach((qItem, idx) => {
      // Calculate height needed for question + options
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      const qTitleText = `Q${idx + 1} (Bank #${qItem.id}). ${qItem.q}`;
      const splitQText = doc.splitTextToSize(qTitleText, contentWidth - 4);
      const qHeight = splitQText.length * 5;

      checkPageBreak(qHeight + 25);

      // Question Title
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(splitQText, margin + 2, y);
      y += qHeight + 1;

      // Options
      const optLabels = ['(A)', '(B)', '(C)', '(D)'];
      qItem.opts.forEach((optStr, optIdx) => {
        const isCorrect = optIdx === qItem.ans;
        doc.setFont('Helvetica', isCorrect ? 'bold' : 'normal');
        doc.setFontSize(8.5);

        if (isCorrect) {
          doc.setTextColor(16, 185, 129); // emerald green for correct answer
        } else {
          doc.setTextColor(51, 65, 85); // slate-700
        }

        const optText = `${optLabels[optIdx]} ${optStr}${isCorrect ? '  ✓ [Correct Answer]' : ''}`;
        const splitOpt = doc.splitTextToSize(optText, contentWidth - 8);

        checkPageBreak(splitOpt.length * 4 + 2);
        doc.text(splitOpt, margin + 6, y);
        y += splitOpt.length * 4.2;
      });

      y += 3; // spacing between questions
      // Light divider line
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, pageWidth - margin, y);
      y += 4;
    });

    y += 6;
  });

  // Add Complete Answer Key Matrix Page
  doc.addPage();
  y = 16;

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'F');
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(`MASTER ANSWER KEY SUMMARY (${list.length} Questions)`, margin + 4, y + 8);

  y += 20;

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);

  const cols = 6;
  const colWidth = contentWidth / cols;
  const optLetters = ['A', 'B', 'C', 'D'];

  list.forEach((q, idx) => {
    const colIdx = idx % cols;
    const rowIdx = Math.floor(idx / cols);

    if (colIdx === 0 && rowIdx > 0 && rowIdx % 35 === 0) {
      doc.addPage();
      y = 16;
    }

    const currentX = margin + colIdx * colWidth;
    const currentY = y + (rowIdx % 35) * 6.5;

    // Background fill for alternate rows
    if ((rowIdx % 35) % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(currentX, currentY - 4.5, colWidth - 1, 6, 'F');
    }

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`Q${idx + 1}:`, currentX + 1, currentY);

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(16, 185, 129);
    doc.text(`(${optLetters[q.ans]})`, currentX + 13, currentY);
  });

  addPageFooter();

  // Save PDF file
  const cleanName = customFileName.endsWith('.pdf') ? customFileName : `${customFileName}.pdf`;
  doc.save(cleanName);
}

