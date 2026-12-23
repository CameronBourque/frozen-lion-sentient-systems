# DLL

A DLL of our own that loads with the game's gameplay DLL, and what its hooks can do. See the [findings index](../README.md).

| File | Topic |
| --- | --- |
| [loading.md](loading.md) | How a mod gets the game to load its own DLL in place of the gameplay DLL, and how that DLL passes every call to the real one |
| [ai-requests.md](ai-requests.md) | Which functions carry an AI's diplomacy request, a hook that logs them, and why a request to an agent stops a local game's round |
