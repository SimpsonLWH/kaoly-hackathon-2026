// Imported first in main.tsx, before the router replaces the address, so an invite link's code is kept.
import { captureReferralCode } from "./referral-code";

captureReferralCode(location, history);
