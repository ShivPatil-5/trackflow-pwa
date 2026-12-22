/* Account sheets: adjust a balance, rename or remove an account, and add a new one. */

function openAdjustSheet(accountId) {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return;
  openSheet(
    `<h3>${escapeHtml(account.name)}</h3>
    <div class="muted sheetSubtitle">Current: ${formatMoney(account.balance)}</div>
    <input id="adjustAmount" class="field" type="number" inputmode="decimal" placeholder="Amount" step="any">
    <div class="seg"><button id="addMoney" class="on">Add</button><button id="deductMoney">Deduct</button></div>
    <div class="accountActions">
      <button id="removeAccount" class="chip big">Remove this account</button>
      <button id="renameAccount" class="chip big">Rename</button>
    </div>`,
    () => {
      const finish = () => {
        closeSheet();
        setTimeout(renderAll, 320);
      }; // redraw once the sheet has slid away
      const apply = (sign) => {
        const amount = parseFloat($('adjustAmount').value);
        if (!(amount > 0)) return;
        account.balance += sign * amount;
        save();
        finish();
      };
      $('addMoney').onclick = () => apply(1);
      $('deductMoney').onclick = () => apply(-1);
      $('renameAccount').onclick = () => renameAccount(account, finish);
      $('removeAccount').onclick = async () => {
        const confirmed = await confirmDialog({
          title: `Remove ${account.name}?`,
          message: `Its balance (${formatMoney(account.balance)}) will no longer count in your totals. Logs that used this account are kept.`,
          confirmLabel: 'Remove account',
          danger: true
        });
        if (!confirmed) return;
        state.accounts = state.accounts.filter((a) => a.id !== accountId);
        save();
        finish();
      };
    }
  );
}

/** Asks for a new name. Logs refer to accounts by id, so history, balance and order are untouched. */
async function renameAccount(account, onDone) {
  const name = await promptDialog({
    title: 'Rename account',
    message: 'Your balance and past logs stay exactly as they are.',
    value: account.name,
    placeholder: 'Account name',
    confirmLabel: 'Save name',
    validate: (value) => {
      if (!value) return 'Enter a name for this account.';
      const taken = state.accounts.some((a) => a.id !== account.id && a.name.toLowerCase() === value.toLowerCase());
      return taken ? `You already have an account called “${value}”.` : '';
    }
  });
  if (name === null || name === account.name) return;
  account.name = name;
  save();
  onDone();
}

function openAddAccountSheet() {
  openSheet(
    `<h3>Add account</h3>
    <input id="accountName" class="field" placeholder="Name (e.g. Paytm, SBI)">
    <input id="accountStart" class="field" type="number" inputmode="decimal" placeholder="Starting amount" step="any">
    <button id="saveAccount" class="primary">Add account</button>`,
    () => {
      $('saveAccount').onclick = () => {
        const name = $('accountName').value.trim();
        if (!name) return;
        state.accounts.push({ id: newId(), name, icon: 'bank', balance: parseFloat($('accountStart').value) || 0 });
        save();
        closeSheet();
        setTimeout(renderAll, 320);
      };
    }
  );
}
