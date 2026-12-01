import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatINR } from './formatters';
import type { Expense, Income, LendingRecord, BorrowingRecord, RecurringPayment } from '../types';

export const exportExpensesToExcel = (expenses: Expense[], filename = 'Expenses_Report.xlsx') => {
  const data = expenses.map((exp, index) => ({
    'Sl. No': index + 1,
    'Expense ID': exp.id,
    'Date': formatDate(exp.date),
    'Title': exp.title,
    'Category': exp.category,
    'Subcategory': exp.subcategory || '-',
    'Amount (INR)': exp.amount,
    'Payment Mode': exp.paymentMode,
    'Paid From Account': exp.paidFromAccount,
    'Merchant': exp.merchant || '-',
    'Notes': exp.description || '-',
    'Tags': exp.tags.join(', '),
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Expenses');
  XLSX.writeFile(workbook, filename);
};

export const exportExpensesToPDF = (expenses: Expense[], title = 'Personal Expense Report') => {
  const doc = new jsPDF('landscape');
  
  // Header
  doc.setFontSize(18);
  doc.setTextColor(37, 99, 235); // Primary color
  doc.text(title, 14, 18);
  
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on: ${formatDate(new Date().toISOString())} | Total Expenses: ${expenses.length}`, 14, 25);

  const totalAmount = expenses.reduce((acc, curr) => acc + curr.amount, 0);
  doc.text(`Total Amount: ${formatINR(totalAmount)}`, 200, 25);

  const tableData = expenses.map((exp, index) => [
    index + 1,
    exp.id,
    formatDate(exp.date),
    exp.title,
    exp.category,
    exp.paymentMode,
    exp.paidFromAccount,
    formatINR(exp.amount),
  ]);

  autoTable(doc, {
    startY: 30,
    head: [['#', 'ID', 'Date', 'Expense Title', 'Category', 'Mode', 'Account', 'Amount']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    styles: { fontSize: 9 },
  });

  doc.save('Expense_Report.pdf');
};

export const exportFinancialSummaryExcel = (
  incomes: Income[],
  expenses: Expense[],
  lendings: LendingRecord[],
  borrowings: BorrowingRecord[],
  recurring: RecurringPayment[]
) => {
  const workbook = XLSX.utils.book_new();

  // Income Sheet
  const incomeData = incomes.map((inc) => ({
    'ID': inc.id,
    'Date': formatDate(inc.date),
    'Source': inc.source,
    'Title': inc.title,
    'Amount (INR)': inc.amount,
    'Account': inc.receivedInAccount,
    'Mode': inc.paymentMode,
  }));
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(incomeData), 'Income');

  // Expenses Sheet
  const expenseData = expenses.map((exp) => ({
    'ID': exp.id,
    'Date': formatDate(exp.date),
    'Title': exp.title,
    'Category': exp.category,
    'Amount (INR)': exp.amount,
    'Account': exp.paidFromAccount,
    'Mode': exp.paymentMode,
  }));
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(expenseData), 'Expenses');

  // Lending Sheet
  const lendingData = lendings.map((len) => {
    const received = len.recoveries.reduce((sum, r) => sum + r.amountReceived, 0);
    return {
      'ID': len.id,
      'Person': len.personName,
      'Mobile': len.mobileNumber,
      'Amount Given': len.amountGiven,
      'Total Received': received,
      'Remaining': len.amountGiven - received,
      'Date Given': formatDate(len.dateGiven),
      'Expected Return': formatDate(len.expectedReturnDate),
      'Status': len.status,
    };
  });
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(lendingData), 'Lending (Given)');

  // Borrowing Sheet
  const borrowingData = borrowings.map((bor) => {
    const repaid = bor.repayments.reduce((sum, r) => sum + r.amountPaid, 0);
    return {
      'ID': bor.id,
      'Lender': bor.lenderName,
      'Mobile': bor.mobileNumber,
      'Amount Borrowed': bor.amountBorrowed,
      'Total Repaid': repaid,
      'Remaining': bor.amountBorrowed - repaid,
      'Borrowing Date': formatDate(bor.borrowingDate),
      'Expected Repayment': formatDate(bor.expectedRepaymentDate),
      'Status': bor.status,
    };
  });
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(borrowingData), 'Borrowing (Taken)');

  // Recurring Sheet
  const recurringData = recurring.map((rec) => ({
    'Title': rec.title,
    'Type': rec.type,
    'Amount (INR)': rec.amount,
    'Frequency': rec.frequency,
    'Next Due Date': formatDate(rec.nextDueDate),
    'Status': rec.status,
  }));
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(recurringData), 'Recurring & EMI');

  XLSX.writeFile(workbook, 'Complete_Financial_Statement.xlsx');
};
