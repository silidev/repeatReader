export interface ConfirmModalOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

/**
 * Displays a non-blocking custom confirmation modal without using window.confirm.
 */
export function showConfirmModal(options: ConfirmModalOptions): Promise<boolean> {
  const modal = document.getElementById('confirmModal');
  const titleEl = document.getElementById('confirmModalTitle');
  const messageEl = document.getElementById('confirmModalMessage');
  const confirmBtn = document.getElementById('confirmModalOk') as HTMLButtonElement | null;
  const cancelBtn = document.getElementById('confirmModalCancel') as HTMLButtonElement | null;

  if (!modal || !titleEl || !messageEl || !confirmBtn || !cancelBtn) {
    return Promise.resolve(false);
  }

  titleEl.textContent = options.title;
  messageEl.textContent = options.message;
  confirmBtn.textContent = options.confirmLabel ?? 'Delete';
  cancelBtn.textContent = options.cancelLabel ?? 'Cancel';
  modal.hidden = false;
  confirmBtn.focus();

  return new Promise((resolve) => {
    const cleanup = (result: boolean) => {
      modal.hidden = true;
      confirmBtn.removeEventListener('click', onConfirm);
      cancelBtn.removeEventListener('click', onCancel);
      modal.removeEventListener('click', onBackdrop);
      document.removeEventListener('keydown', onKeyDown);
      resolve(result);
    };

    const onConfirm = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdrop = (event: MouseEvent) => {
      if (event.target === modal) {
        cleanup(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cleanup(false);
      }
    };

    confirmBtn.addEventListener('click', onConfirm);
    cancelBtn.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKeyDown);
  });
}
