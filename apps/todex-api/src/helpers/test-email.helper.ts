/** Addresses on domains reserved for tests, which nobody can own. */
export function isTestEmail(email: string): boolean {
  return /[@.](test|example|invalid|localhost|example\.(com|net|org))$/i.test(
    email.trim(),
  );
}
