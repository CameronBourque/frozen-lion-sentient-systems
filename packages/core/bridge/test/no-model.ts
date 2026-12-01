// The model setting of a config whose model isn't picked yet, as a config
// file with no model section loads.

import { type ModelSetting, NO_PRICE } from "../src/config.js";

export const NO_MODEL: ModelSetting = { mode: "api-key", provider: "", id: "", effort: "", price: NO_PRICE };
