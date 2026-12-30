# Ensaio RBK

App web grátis para estudar música: a pessoa escolhe uma música ou um vídeo que já tem, e o app separa os instrumentos no próprio aparelho. O som não sai do aparelho, a não ser que a pessoa toque em Enviar ou ligue o próprio Google Drive.

- `public/`: o site inteiro, sem montagem
- `public/marca/`: símbolo, ícones, capa dos links e letra do visual Pistas; `tema.js` troca entre claro e escuro; as cores ficam em variáveis no fim de `estilo.css`
- `public/dev/`: assinatura da iMoisés-Conecta (mascote e fonte Manrope), usada na abertura e no rodapé
- `public/pecas/`: motor de IA e mudança de tom; licenças em `LICENCAS.txt`
- `public/remessa.js`: prepara e sobe as trilhas de um link; serve ao Enviar e ao acesso criado no ADM, que pode levar uma música junto (`/api/m?c=CODIGO#visita=SENHA`). O pacote é preparado assim que a música abre e fica guardado no aparelho, em `link.zip`
- `public/marca.js` e `public/compasso.js`: acham as batidas e o tempo 1 com o modelo Beat This! pequeno; `batida.js` é a conta antiga, que vale quando o modelo não baixa. `public/mesa.js` e `public/revisa.js`: a revisão do metrônomo. O campo `pulso.lista` é a grade que o metrônomo e a voz guia seguem; `pulso.auto` guarda a do app, para desfazer
- `api/_blob.js`: o acesso ao Vercel Blob. A música de demonstração (ação `demo` de `api/acesso.js`) é um link com o prazo esticado para 30 dias
- `public/abertura.js`: as aberturas do app, com desenho e som gerados na hora; a que vale é escolhida nos Ajustes do ADM. `VERSAO`, no começo dele, é o número que aparece ao tocar no ícone do app e sobe a cada entrega; `cardgif.js` é o card animado em GIF, que vai no Enviar do celular; no computador vai só o link, com o card parado (o `cardvideo.js` não é mais usado e pode ser apagado)
- `api/m.js`: os links do Enviar. As trilhas e o nome ficam 7 dias no Vercel Blob (armazenamento público, variável `BLOB_READ_WRITE_TOKEN`)
- `api/acesso.js` e `api/_acesso.js`: a entrada com senha e a área de ADM (`public/adm.html`). Precisam de um banco Neon ligado ao projeto na Vercel (`DATABASE_URL`; as tabelas `ensaio_dados` e `ensaio_registro` se criam sozinhas) e da variável `ADM_CHAVE`, que cria o primeiro ADM e serve para quem esqueceu a senha. Sem eles, o app abre sem pedir senha. IP, cidade e registros se apagam em 90 dias
- `public/acesso.js`: a porta. O `app.js` só começa depois que ela libera
- `public/cofre.js`: a música em pacotes pequenos (MP3 em pedaços de 10 segundos, `som.zip` e um por trilha autoral). No celular, as faixas inteiras só existem enquanto a música está em uso
- `public/nuvem.js`, `public/junta.js` e `api/drive.js`: a cópia no Google Drive de cada pessoa, com a permissão `drive.file`. Precisam das variáveis `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` e do endereço de volta `https://ensaio-rbk.vercel.app/api/drive` no Google; sem elas, o quadro do Drive não aparece
- `public/fundo.js` e `public/tique.js`: a música continua com a tela bloqueada ou em outro app, com os botões na tela de bloqueio. Fora da tela, `public/leve.js` entrega a música já misturada, para o celular cuidar de um som só. O vídeo do YouTube fica de fora, pelas regras dele
- `api/_avisa.js` e o fim de `public/sw.js`: as notificações da sala (Web Push). As chaves nascem sozinhas no banco, sem variável na Vercel
- `public/sala.js`, `api/sala.js` e `api/_sala.js`: a sala de ensaio. O som não passa pela sala: cada aparelho baixa as trilhas, que sobem trancadas (`public/sigilo.js`, em `s/` no Vercel Blob) e só abrem com a chave que a sala entrega a quem está nela, e toca as suas, e a sala guarda só em que ponto a música está e em que instante do relógio do servidor. As mensagens do chat e as fichas do repertório do portal (`public/fichacifra.js` desenha a letra e a cifra) também ficam na sala. Se o portal mandar a caixa `cifras` (as versões de cada cifra e quem assinou), as pessoas votam e vale a mais votada (`contaVotos`). A conta `posicao` está nos dois lados e tem que ser igual. Usa o mesmo banco do acesso
- `public/ajudante.js` e `public/ajudantetela.js`: "Puxar do meu PC", só para o ADM. É a ligação com o Ajudante RBK, um programa local do dono, que roda no computador dele, fica fora deste repositório e nunca vai para a Vercel. Os botões, na tela principal e na sala, só aparecem com as três coisas: login de ADM, a chave guardada neste navegador (Ajustes do ADM, `localStorage['rbk-ajudante-chave']`) e a resposta do Ajudante em `http://localhost:47821/ping`. O WAV vem do próprio computador e segue o caminho de um arquivo escolhido à mão; a chave não passa pelo servidor. Quem não é ADM nem baixa o `ajudantetela.js`. Para tirar a função do app, basta apagar a linha do `app.js` que o carrega e o quadro `quadroAjudante` do `adm.js`
- `public/volta.js`: o botão de voltar do Android fecha a tela de cima, em vez de fechar o app
- `public/sw.js`: abre o app sem internet. Com internet, tudo vem do site
- `vercel.json`: os cabeçalhos COOP e COEP são obrigatórios; sem eles a separação usa um núcleo só

O modelo (55 MB) vem do Hugging Face na primeira vez, em versão fixa e conferida por sha256.

Publicação: cada envio para a `main` vai ao ar pela Vercel.
