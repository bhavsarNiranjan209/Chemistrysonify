export function bindLanguageButtons(load: () => Promise<unknown>) {
  const dialog = document.querySelector<HTMLDialogElement>('#languages')!
  document.querySelectorAll<HTMLButtonElement>('[data-language]').forEach((button) => {
    let timer: number
    const reset = () => {
      clearTimeout(timer)
      button.onpointermove = button.onpointerleave = null
      delete button.dataset.holding
      delete button.dataset.hint
    }
    function open() {
      reset()
      button.focus({ preventScroll: true })
      void load().then(() => dialog.showModal())
    }
    button.onpointerdown = (event) => {
      if (!event.isPrimary || event.button) return
      reset()
      void load()
      button.onpointerleave = reset
      button.dataset.holding = '1'
      const { clientX, clientY } = event
      button.onpointermove = (e) => {
        if (Math.hypot(e.clientX - clientX, e.clientY - clientY) > 14) reset()
      }
      timer = window.setTimeout(open, 600)
    }
    button.onpointerup = () => {
      if (!button.dataset.holding) return
      reset()
      button.dataset.hint = ''
      timer = window.setTimeout(reset, 2600)
    }
    button.onpointercancel = button.onblur = reset
    window.addEventListener('blur', reset)
    button.oncontextmenu = (e) => e.preventDefault()
    // Native keyboard activation and assistive clicks have no pointer click count.
    button.onclick = (e) => {
      if (!e.detail) open()
    }
  })
}
