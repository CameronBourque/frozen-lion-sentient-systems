// The model setting a config with no model section loads with.

import { type ModelSetting, NO_PRICE } from "../src/config.js";

export const NO_MODEL: ModelSetting = { mode: "api-key", provider: "", id: "", effort: "", price: NO_PRICE };
