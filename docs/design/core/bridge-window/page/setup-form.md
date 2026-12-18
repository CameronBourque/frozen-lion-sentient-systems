# Setup form

The form that sets up the built-in agent, which covers the feed while it is open. Part of the [page](README.md).

## Opening

**Set up** and **Edit** in the [**Setup** frame](frames.md#setup-frame) open the form. `setupForm` in `ui/src/setup-form.ts` draws it once, in `#setup-form`, which sits over the [feed's frame](feed/frame.md#feed-frame) beside the [sidebar](sidebar.md).

- **Over the feed.** The form covers the feed, and the feed is inert under it. The feed keeps its size, so its lists keep their place and go on following new records.
- **Start.** The form reads `GET /setup-options` each time it opens, since a provider's readiness can change. It starts on the applied setup from the status.
- **Saved setup.** With none applied, the form reads [`GET /saved-setup`](../control/control-api.md) beside the modes and starts on the config file's saved setup, such as one the [launch](../launch.md#saved-setup) couldn't apply. With neither, it starts on a blank choice in API key mode.
- **Focus.** The form takes the focus as it opens, and gives it to the checked run mode once the modes are read.

## Fields

`setupFields` in the [setup view](../control/views.md#setup-view) holds the form's rules apart from how it is drawn. It takes the choice so far and what the form has read, and gives each field's options, whether it acts, and the reason when it doesn't.

- **Run mode.** A radio button for each mode, in the order the bridge gives them. A mode with no providers is off, and so is one where no provider shows, with each provider's reason. A mode that doesn't hold or hides the chosen provider drops it, with the model and the effort.
- **Provider.** The mode's providers that can play or that the form can make ready: every provider in API key mode, since the key field fixes it, and in a plan mode each one that is ready or has a [sign-in](#sign-in). The reasons of the others show under the field.
- **Model.** Off with the reason until the provider is picked, the provider is ready, and `GET /models` has answered. Outside API key mode, a failed list shows its error in the field's place. The list's warnings, and the chosen model's own warning, show under it.
- **Valid key.** In API key mode, the model and effort fields say "Set a valid API key first" until the provider has a key and its list loads.
- **Signed in.** For a provider that signs in through the browser, they say "Sign in first" until its plan is signed in.
- **Price.** A model's label carries its price in API key mode, as the bridge writes it.
- **Sign-in.** In a mode with a plan login, the [plan login](#plan-login) choice. The model and effort fields say "Reading the sign-ins" until the options are read.
- **Effort.** The chosen model's efforts. A new model keeps the effort only when it offers it.
- **Reads.** A change of mode or provider that leaves a ready provider reads its models. A list that answers after the mode or the provider changed is dropped, and a list that loads drops a model it doesn't hold.

## API key

`keyField` in `ui/src/key-field.ts` shows the provider's API key under the provider. The setup view's key field shows once a provider is picked in API key mode.

- **Key.** Each time the field shows a new provider, it reads [`GET /api-key`](../control/control-api.md), and fills the key the provider plays on, or nothing. The field is off while it reads.
- **Masked.** The key is masked each time the form opens or the provider changes. The eye button inside the box, at its right, shows the key, and masks it again.
- **Sending.** When the focus leaves a changed key, or on Enter, the field posts it to [`POST /api-key`](../control/control-api.md), trimmed. A refusal shows under the field. A key the bridge already holds isn't sent again.
- **After a key.** Once the bridge holds a new key, the form reads `GET /setup-options` again, so the provider is ready, and reads its models. A list that fails, such as for a wrong key, shows its error under the key field, apart from the field's own refusal.
- **Disk.** The key stays in memory until **Save**, which writes it with the setup, as the [API key](../control/setup.md#api-key) says.

## Sign-in

`signInField` in `ui/src/sign-in-field.ts` shows the sign-in under the provider. The setup view's sign-in field shows once the mode's picked provider has a sign-in, such as **Continue with ChatGPT** in the [subscription token](../../run-modes/subscription-token.md) mode.

- **Button.** The provider's sign-in button, or **Sign in again** once its plan is signed in, so the user can change the account.

  A signed-in plan says "Signed in", or "Signed in for this session only" while the checkbox is clear. It follows the `sign-in` [action](../control/actions.md), so it is off during a run and while a sign-in waits.
- **Keep.** The **Keep me signed in on this computer** checkbox starts on the saved answer from [`GET /keep-sign-in`](../control/control-api.md), read once each time the form opens.

  Each change posts `POST /keep-sign-in` at once, with no sign-in, and the bridge saves it and moves the plan's tokens on or off the disk, as the [sign-in](../control/setup.md#sign-in) says.

  The checkbox is off while its change posts. A change the bridge doesn't take goes back, with the reason under the field. No action turns it off, since a change only moves the tokens.
- **Waiting.** The button posts [`POST /sign-in`](../control/control-api.md), which replies once the sign-in waits. While the status's `signIn` waits, the field says to finish the sign-in in the browser.
- **After a sign-in.** When the status stops waiting, the form reads `GET /setup-options` again, so the provider is ready, and reads its models.
- **Failure.** A refusal shows under the field at once. A sign-in that failed after the browser shows the status's reason under the field, for its provider, until the next sign-in.

## Plan login

In a mode with a [plan login](../../picker/sign-in.md#plan-login), such as a Claude plan in the Agent SDK, a **Sign-in** field under the provider chooses between the plan and **API key**. The setup view's login field shows once such a provider is picked.

- **Options.** The form reads [`GET /sign-in-options`](../control/control-api.md) for the picked provider, and offers the logins that the picker's rule calls usable. The reason of one that isn't usable shows under the field, and with neither usable the field is off with both.
- **Start.** The field starts on the first usable login, the plan when it is ready, as the picker's **Sign-in** menu does. With one usable, the form picks it and still shows it.
- **API key.** Picking **API key** shows the [key field](#api-key), and the model list waits for a key, as in API key mode. A key that the bridge takes reads the sign-ins again.
- **Sending.** The form sends the pick in the model list's query and in `POST /setup`, so the list and the setup play on the same login.

## Saving

**Save** posts the choice to [`POST /setup`](../control/control-api.md) with `save` true, so the model goes to the config file as the [applied setup](../control/setup.md#applied-setup) says.

- **Save.** It is on once each field is picked and the setup action acts. Its title names the first field left to pick, or the action's reason.
- **Key first.** A changed key is sent before the setup, and a refused key stops the save, so the saved setup plays on the key the field shows.
- **Status.** Each status sets **Save** from the setup action, and leaves the fields as the user left them.
- **Refusals.** A refusal's `problems` put each error under its field. An error about no field shows under the fields. The form stays open.
- **Closing.** A save that acts, **Cancel**, or Esc closes the form and gives the focus back to the button that opened it. A status whose connection isn't the built-in agent closes it too.

## Decisions

| Decision | Reason |
| --- | --- |
| The form covers the feed, not the sidebar | The sidebar is 240 pixels wide. A provider's reason and a model's label with its price need a line of their own |
| The feed stays drawn under the form | A hidden list loses its scroll position, and the feed goes on following new records while the form is open |
| The form's rules live apart from its view | Each field's state is data that the tests check without the DOM, and the API key and the sign-in add rules there, not branches in the view |
| A provider shows when it can play or the form can make it ready | The API key field needs the provider picked to hold a key for it, and the sign-in needs it picked to sign in. A provider that nothing on the form can fix would lead nowhere, so its reason shows under the field instead |
| **Save** saves the setup to the config file | The window is how a player sets up the agent. A setup that only lasts the session would ask again at each launch |
| The form holds no limits | The **Limits** frame sets them, so a limit has one place to change |
| The key field shows the key the provider plays on, masked | The user can check the key before a run spends on it. A mask on each load keeps it off the screen until they ask |
| In API key mode, a failed model list is the key's error | The list is the request that tests the key. Its error shows where the user fixes it, and the fields under it say what they wait for, in one message for a missing key and a refused one |
| The page draws its own eye button, and hides WebView2's | WebView2's reveal button shows only while a new key is typed, and hides once the focus leaves or the page fills the key, so it can't show a saved key. One button that always shows is clearer than two |
| A key is sent when the focus leaves it, with no button | A pasted key needs no other step, and the model list that follows tests it. A key the bridge already holds isn't sent, so moving through the form sends nothing |
| The key field lives in its own file, with its rule in the setup view | The sign-in's API key choice in a plan mode can show the same field by its rule |
| The form reads a sign-in's failure from the status | The reply comes before the browser does, so the result has to come later. The status already tells the form when the wait ends, and its failure comes with it, so the form needs no log parsing |
| A signed-in plan still shows its button, as **Sign in again** | The user can switch accounts, or sign in again to change whether the tokens are kept |
| Only **Save** follows each status | A status comes with each model call during a run, and a select drawn again would close under the user |
| With one login usable, the form picks it and still shows the field | The field says which login the setup plays on, and the reason under it says why the other can't. The picker skips its menu since a menu with one row only costs a key |
| A refusal for a hidden field shows under the fields | Its error on the field would never show, as for a sign-in refused in a mode with no plan login |
| The form closes when the connection isn't the built-in agent | It sets up the built-in agent, and the sidebar no longer shows its frames |
