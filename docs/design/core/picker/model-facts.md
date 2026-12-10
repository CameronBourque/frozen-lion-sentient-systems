# Model facts

Where a model's price, tool support, and effort levels come from, and how the bridge caches them. Part of the [model picker](README.md).

`cachedFacts` and `priceFor` in `src/model/model-facts.ts` look up facts about each model, such as its price, in OpenRouter's public model list, while the picker lists the models. It gives each provider's own price.

OpenRouter names a model `anthropic/claude-opus-5.5` where Anthropic's API says `claude-opus-5-5`, so the lookup counts a dot and a dash as the same.

It also finds a model whose ID ends in a release date, which Anthropic uses for older models, by its ID without the date. It skips variants such as `:batch`.

The bridge keeps the facts in `cache/models.json` in the config file's folder, and fetches it again once the copy is a day old. When the fetch fails, an older copy still serves.

Applying a choice gives the model the list's price, unless you saved a price for the same model. When the file can't be read, or has no price for the model, the apply warns and the price stays unset.

## Decisions

| Decision | Reason |
| --- | --- |
| Model facts come from OpenRouter's public model list | No library or provider API gives a price. Its prices match the providers' own, it needs no key, and it also lists each model's tool support and effort levels |
| The model facts are cached for a day | The list is about a megabyte, and prices change rarely. Without the cache, every start in a terminal waits for it |
| Each price the user saved for the same model wins over the list, and an unset one takes the list's | The user may have entered it, such as a discount the list doesn't know. A price saved before the cache prices existed gains them |
| Picking another model replaces the price | The price belonged to the old model, and a stale price gives a wrong cost |
