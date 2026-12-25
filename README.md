# Ensaio RBK

App web grátis para estudar música: a pessoa escolhe uma música ou um vídeo que já tem, e o app separa os instrumentos no próprio aparelho. O arquivo não é enviado a nenhum servidor.

- `public/`: o site inteiro, sem montagem e sem servidor
- `public/marca/`: símbolo, ícones, capa dos links e letra do visual Pistas; `tema.js` troca entre claro e escuro; as cores ficam em variáveis no fim de `estilo.css`
- `public/dev/`: assinatura da iMoisés-Conecta (mascote e fonte Manrope), usada na abertura e no rodapé
- `public/pecas/`: motor de IA e mudança de tom; licenças em `LICENCAS.txt`
- `vercel.json`: os cabeçalhos COOP e COEP são obrigatórios; sem eles a separação usa um núcleo só

O modelo (55 MB) vem do Hugging Face na primeira vez, em versão fixa e conferida por sha256.

Publicação: cada envio para a `main` vai ao ar pela Vercel.
