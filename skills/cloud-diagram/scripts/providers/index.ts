import { aws } from "./aws.ts";
import type { Cloud } from "./cloud.ts";

export const clouds: Record<string, Cloud> = { aws };
