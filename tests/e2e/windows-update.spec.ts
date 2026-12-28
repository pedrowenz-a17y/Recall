import {test,expect} from '@playwright/test'

test('atualiza na mesma instalação somente após baixar, verificar e confirmar', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'userAgent',{value:'Windows'})
    let checks=0, downloads=0
    Object.assign(window,{isTauri:true,__TAURI_INTERNALS__:{
      transformCallback:()=>1,
      invoke:async(command:string,args:Record<string,unknown>)=>{
        if(command==='firebase_enabled')return {enabled:true,managed:true}
        if(command==='check_update')return {current:'0.6.10',available:++checks===1?null:'0.6.11',ready:false}
        if(command==='download_update'){
          if(++downloads===1)throw 'Assinatura inválida'
          return
        }
        if(command==='install_update'){
          sessionStorage.setItem('installed',String(args.version))
          throw 'Conclua a captura em andamento.'
        }
        return {unlocked:false,exists:true}
      },
    }})
  })
  await page.goto('/')
  await page.getByRole('button',{name:'Configurações'}).click()
  const check=page.getByRole('button',{name:'Verificar atualizações'})
  await check.click()
  await expect(page.getByText('Você está usando a versão mais recente.')).toBeVisible()
  await check.click()
  await page.getByRole('button',{name:'Baixar atualização'}).click()
  await expect(page.getByRole('alert')).toContainText('Assinatura inválida')
  const restart=page.getByRole('button',{name:'Atualizar e reiniciar'})
  await expect(restart).toHaveCount(0)
  await check.click()
  await page.getByRole('button',{name:'Baixar atualização'}).click()
  await expect(page.getByText(/Atualização verificada/)).toBeVisible()
  expect(await page.evaluate(()=>sessionStorage.getItem('installed'))).toBeNull()
  await restart.click()
  await expect(page.getByRole('alert')).toContainText('Conclua a captura')
  expect(await page.evaluate(()=>sessionStorage.getItem('installed'))).toBe('0.6.11')
})
