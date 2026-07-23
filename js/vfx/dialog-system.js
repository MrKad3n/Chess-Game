import { animationSystem } from './animation-system.js';

const dialog = document.getElementById('arcane-dialog');
const title = dialog.querySelector('.dialog-title');
const message = dialog.querySelector('.dialog-message');
const cancelButton = dialog.querySelector('.dialog-cancel');
const confirmButton = dialog.querySelector('.dialog-confirm');

export function showArcaneDialog({
    title: heading = 'Arcane Notice',
    message: body,
    confirmLabel = 'Continue',
    cancelLabel = null
}) {
    return new Promise(resolve => {
        title.textContent = heading;
        message.textContent = body;
        confirmButton.textContent = confirmLabel;
        cancelButton.textContent = cancelLabel || 'Cancel';
        cancelButton.classList.toggle('hidden', !cancelLabel);

        const finish = value => {
            dialog.close();
            confirmButton.removeEventListener('click', onConfirm);
            cancelButton.removeEventListener('click', onCancel);
            dialog.removeEventListener('cancel', onNativeCancel);
            resolve(value);
        };
        const onConfirm = () => finish(true);
        const onCancel = () => finish(false);
        const onNativeCancel = event => {
            event.preventDefault();
            finish(false);
        };
        confirmButton.addEventListener('click', onConfirm);
        cancelButton.addEventListener('click', onCancel);
        dialog.addEventListener('cancel', onNativeCancel);

        dialog.style.opacity = '0';
        dialog.style.transform = 'translateY(12px) scale(.94)';
        dialog.showModal();
        animationSystem.animate(dialog, {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.28,
            ease: 'back.out(1.3)'
        });
        confirmButton.focus();
    });
}
