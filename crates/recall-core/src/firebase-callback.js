const token = location.hash.slice(1)
const status = document.querySelector('#status')
history.replaceState(null, '', location.pathname)

async function complete() {
  if (!token) throw new Error()
  const response = await fetch(location.pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(token),
    redirect: 'error',
  })
  if (!response.ok) throw new Error()
  status.textContent = 'Confirmação enviada. Você pode fechar esta aba e voltar ao Recall.'
}

void complete().catch(() => {
  status.textContent = 'A confirmação expirou ou o Recall foi fechado. Volte ao app e tente novamente.'
})
