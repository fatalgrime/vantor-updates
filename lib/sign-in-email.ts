export const vantorDomains = ["vantor.group", "updates.vantor.group"] as const;
type VantorDomain = (typeof vantorDomains)[number];

export type SignInEmail = {
  input: string;
  domain: VantorDomain;
  custom: boolean;
};

export const defaultSignInEmail: SignInEmail = {
  input: "",
  domain: vantorDomains[0],
  custom: false,
};

const emailPattern = /^[^\s@]+@[^\s@]+$/;

export function resolveSignInEmail({ input, domain, custom }: SignInEmail) {
  const value = input.trim();
  if (!value) return null;
  const email = custom || value.includes("@") ? value : `${value}@${domain}`;
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

export function updateSignInEmail(
  selection: SignInEmail,
  input: string,
): SignInEmail {
  const address = input.trim();
  if (selection.custom || !emailPattern.test(address))
    return { ...selection, input };
  const [username, host] = address.split("@");
  const domain = vantorDomains.find((value) => value === host.toLowerCase());
  return domain
    ? { input: username, domain, custom: false }
    : { ...selection, input: address, custom: true };
}

export function switchSignInEmailMode(selection: SignInEmail): SignInEmail {
  if (selection.custom) {
    const [username, host] = selection.input.trim().split("@");
    const domain =
      vantorDomains.find((value) => value === host?.toLowerCase()) ??
      selection.domain;
    return { input: username, domain, custom: false };
  }
  return {
    ...selection,
    input: resolveSignInEmail(selection) ?? selection.input,
    custom: true,
  };
}
