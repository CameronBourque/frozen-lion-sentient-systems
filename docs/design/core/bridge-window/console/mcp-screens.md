# MCP screens

How the console's **Connection help** shows the MCP configuration, and the log lines while an MCP client plays. Part of the [console](README.md).

## Connection help screen

When the connection becomes MCP, at launch or from the [**Main menu**](README.md#main-menu), the console first shows **Connection help**: the [MCP configuration](../../mcp-server/configuration.md) from the status's [`mcpServer`](../control/session.md#mcp-server-state). Enter goes on to the [log screen](#log-screen), and `h` there shows **Connection help** again. Esc goes back one screen.

`askConnectionHelp` in `src/control/console/mcp-screen.ts` asks it as a question, as a menu is asked, so the full screen draws it in the pane and the line console prints it as lines:

```
Connection help (Left and Right pick the file type, Down the shape, Enter when you're done, Esc to go back)
Paste the text below into your MCP client's settings.
> File type   [JSON]   TOML   YAML
  Shape       mcpServers, type "http"   (1 of 7)
Read by Claude Code, VS Code (Copilot agent), Cursor

{
  "mcpServers": {
```

- **Paste.** A line says what to do with the text.
- **File type.** The file types in the order the bridge gives them, with the shown one in brackets. It starts on JSON.
- **Shape.** The shown shape, with its place among the file type's shapes. The row shows only when the file type has more than one shape.
- **Clients.** A line names the clients that read the shown shape.
- **Text.** The shape's text, with nothing before each line, so text selected in the terminal pastes as it is.
- **States.** While the server is off or starting, or after it failed, the screen shows the window's sentence for the state in place of the rows and the text. It draws again on each status change, so the text shows once the server serves.

## Connection help keys

The screen reads its own keys until Enter, as a menu does, and its heading names the keys that act:

- Left and Right pick the file type on its row, and the shape on the shape row. Each stops at the first and the last.
- Down moves to the shape row, when the file type has more than one shape. Up goes back to the file type.
- Enter, once the user is done, goes on to the log screen. Ctrl+C means what it means anywhere in the console.
- Esc goes back one screen: to the **Main menu** when the connection has just become MCP, and to the log screen after `h`. `askConnectionHelp` returns `back`, and the console decides where back is.

The console keeps the choice for the session, with a shape for each file type, so `h` shows it as it was left. Each open starts on the file type's row.

`src/control/views/mcp-choice.ts` falls back to the first file type or shape that the configurations hold, as the window's [**MCP connection help** frame](../page/frames.md#mcp-connection-help-frame) does.

## Log screen

The log screen is the console's screen of log lines, with the [MCP header](full-screen/layout.md#header): the title, the turn, and a row for each link that is down. The [footer](keys.md) offers `[h] Connection help`, `[esc] Main menu`, the scroll keys, and `[q] Quit`. The run's keys don't act with MCP.

## Decisions

| Decision | Reason |
| --- | --- |
| **Connection help** shows first, and Enter leaves it for the log | A user who chooses MCP needs the text to paste before the client can play. Once it is pasted, the log shows what the client does |
| **Connection help** is a question, not a kind of pane | A question draws in the full screen's pane and in the line console with no change to either, and reads its keys alone, as the menus do |
| The screen draws again on each status change | The server starts after the connection changes, so the first drawing can come before the text. A question drawn only on its keys would keep the sentence for a server that already serves |
| The text has no marker or indent before its lines | The terminal has no clipboard call that every terminal allows, so the user selects the text. Anything before a line would be copied with it |
| The state sentences and the choice's fallback live in the bridge, and the window's frame reads them | Both front ends say the same thing about a server that failed, and keep a choice the same way, so neither can drift |
| The screen and the key are named **Connection help**, and Enter is "when you're done" | A user who isn't technical knows what help to connect a client is for, where "configuration" and "log" name the bridge's parts. The key is `h` for help |
| The window's frame is **MCP connection help** | The sidebar also has a **Connection** frame, and the longer title tells the two apart |
| Esc in **Connection help** goes back one screen, not always to the **Main menu** | Esc goes back one step in every menu of the console. After `h`, the user came from the log, and a press that left MCP would end the client's connection |
| Left and Right stop at the ends | The rows are short, and a stop shows where the list ends. Wrapping would move from YAML back to JSON with no sign |
