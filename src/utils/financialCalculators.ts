export interface EmiInput {
  principal: number;
  annualRate: number;
  tenureMonths: number;
}

export interface EmiRow {
  month: number;
  openingBalance: number;
  payment: number;
  principal: number;
  interest: number;
  closingBalance: number;
}

export interface EmiResult {
  monthlyEmi: number;
  totalPrincipal: number;
  totalInterest: number;
  totalRepayment: number;
  schedule: EmiRow[];
  annual: Array<{ year: number; openingBalance: number; closingBalance: number; principal: number; interest: number; payment: number }>;
}

export interface SalaryInput {
  basic: number;
  hra: number;
  allowances: number;
  bonus: number;
  epf: number;
  professionalTax: number;
  incomeTax: number;
  otherDeductions: number;
}

export interface SalaryResult {
  monthlyGross: number;
  monthlyDeductions: number;
  monthlyTakeHome: number;
  annualGross: number;
  annualDeductions: number;
  annualTakeHome: number;
}

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const finitePositive = (value: number) => Number.isFinite(value) && value >= 0;

export function validateEmiInput(input: EmiInput): string | null {
  if (!finitePositive(input.principal) || input.principal <= 0) return 'Loan amount must be greater than zero.';
  if (!finitePositive(input.annualRate)) return 'Interest rate must be zero or greater.';
  if (!Number.isInteger(input.tenureMonths) || input.tenureMonths <= 0 || input.tenureMonths > 600) return 'Tenure must be between 1 and 600 months.';
  return null;
}

export function calculateEmi(input: EmiInput): EmiResult {
  const error = validateEmiInput(input);
  if (error) throw new Error(error);
  const monthlyRate = input.annualRate / 1200;
  const rawEmi = monthlyRate === 0
    ? input.principal / input.tenureMonths
    : input.principal * monthlyRate * ((1 + monthlyRate) ** input.tenureMonths) / (((1 + monthlyRate) ** input.tenureMonths) - 1);
  if (!Number.isFinite(rawEmi)) throw new Error('Unable to calculate a finite EMI.');
  let balance = input.principal;
  const schedule: EmiRow[] = [];
  for (let month = 1; month <= input.tenureMonths; month += 1) {
    const interest = monthlyRate === 0 ? 0 : balance * monthlyRate;
    const payment = month === input.tenureMonths ? balance + interest : rawEmi;
    const principal = payment - interest;
    const closingBalance = Math.max(0, balance - principal);
    schedule.push({ month, openingBalance: round(balance), payment: round(payment), principal: round(principal), interest: round(interest), closingBalance: round(closingBalance) });
    balance = closingBalance;
  }
  const totalInterest = round(schedule.reduce((sum, row) => sum + row.interest, 0));
  const totalRepayment = round(input.principal + totalInterest);
  const annual = Array.from({ length: Math.ceil(input.tenureMonths / 12) }, (_, index) => {
    const rows = schedule.slice(index * 12, index * 12 + 12);
    return { year: index + 1, openingBalance: rows[0]?.openingBalance || 0, closingBalance: rows[rows.length - 1]?.closingBalance || 0, principal: round(rows.reduce((sum, row) => sum + row.principal, 0)), interest: round(rows.reduce((sum, row) => sum + row.interest, 0)), payment: round(rows.reduce((sum, row) => sum + row.payment, 0)) };
  });
  return { monthlyEmi: round(rawEmi), totalPrincipal: round(input.principal), totalInterest, totalRepayment, schedule, annual };
}

export function validateSalaryInput(input: SalaryInput): string | null {
  if (Object.values(input).some((value) => !finitePositive(value))) return 'Salary values must be finite and zero or greater.';
  return null;
}

export function calculateSalary(input: SalaryInput): SalaryResult {
  const error = validateSalaryInput(input);
  if (error) throw new Error(error);
  const monthlyGross = round(input.basic + input.hra + input.allowances + input.bonus);
  const monthlyDeductions = round(input.epf + input.professionalTax + input.incomeTax + input.otherDeductions);
  return { monthlyGross, monthlyDeductions, monthlyTakeHome: round(monthlyGross - monthlyDeductions), annualGross: round(monthlyGross * 12), annualDeductions: round(monthlyDeductions * 12), annualTakeHome: round((monthlyGross - monthlyDeductions) * 12) };
}
