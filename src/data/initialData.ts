import { BusinessProfile } from "../types";

// Neutral, non-identifying defaults. Real values come from the backend once it
// loads; we never show a fake business identity (name, owner, bank, tax) before
// then — that would look like real data that isn't there.
export const initialBusinessProfile: BusinessProfile = {
  businessName: "",
  businessNameAr: "",
  ownerName: "",
  ownerNameAr: "",
  taxNumber: "",
  commercialRegister: "",
  phone: "",
  email: "",
  address: "",
  defaultCurrency: "EGP",
  defaultVatRate: 14,
  bankDetails: {
    bankName: "",
    accountNumber: "",
    iban: "",
    instaPayHandle: "",
    vodafoneCashNumber: "",
  },
};
