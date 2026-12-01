# Absenteísmo — Enfermagem

Aplicativo web com a identidade visual e o logotipo fornecido do Instituto Dante Pazzanese de Cardiologia. Cadastro mensal da equipe e lançamento único das ausências para preencher a relação nominal da diretoria, a FORM 022ENF.SEC e os gráficos.

## Uso

1. Selecione o mês e o ano e cadastre a equipe. Nos meses seguintes, copie a equipe anterior e ajuste as alterações.
2. Registre o motivo, as datas e os plantões ou dias de trabalho efetivamente perdidos. Para faltas e licenças médicas até 15 dias, escolha um período contínuo ou adicione datas separadas no mesmo mês. Confira a quantidade de plantões realmente perdidos. Para férias/licença-prêmio, informe o período em dias corridos.
3. Confira os modelos e exporte o Excel anual. O arquivo abre na relação nominal da competência selecionada.

Os dados são salvos apenas no navegador. O site e seus arquivos publicados não contêm os registros históricos nem os nomes de profissionais dos anexos. Use o backup JSON para guardar os registros e restaurá-los em outro navegador. A versão inicial não oferece sincronização automática entre aparelhos.

Datas separadas são preservadas na tabela de ocorrências, na relação nominal e no backup. Os dias entre as datas não entram no afastamento e não impedem registrar outras ocorrências nesses intervalos. A exportação identifica a primeira data, a última data, a lista exata e o tipo de registro na base de ocorrências. Os backups anteriores continuam compatíveis.

## Cálculos

| Regime | Carga mensal |
| --- | --- |
| Estado | 120h |
| FAJ | 180h |
| Duplo vínculo | 120h + 3 × 12h = 156h |
| Estado diário | 8h × dias úteis previstos, ajustáveis por mês |

Taxa = horas de ausências não previstas / horas previstas da equipe. Horas previstas da equipe = carga mensal da equipe menos férias/licença-prêmio. O desconto previsto usa dias corridos × carga mensal / dias do mês. O indicador sem INSS também exclui maternidade do numerador, como no anexo. O anual é ponderado pelas horas, sem média de percentuais. ADM consta na relação nominal e fica fora do indicador assistencial.

## Arquivo Excel

A exportação combina as partes nativas dos anexos, preserva o layout obrigatório e acrescenta folhas de dados e gráficos editáveis criados com Artifact Tool. O aplicativo preenche as células e os respectivos caches, mantendo as fórmulas e os gráficos conectados. Em 2026 o arquivo contém apenas novembro e dezembro: duas relações nominais, duas FORM, duas folhas de taxas e cinco folhas de análise/dados. A partir de 2027 inclui os 12 meses do ano. Meses anteriores a novembro de 2026 ficam fora dos relatórios e gráficos. As diferenças de fórmulas encontradas nos anexos estão documentadas na interface.

A FORM mensal usa a aba de dezembro do anexo como referência de layout. Cada mês está configurado para imprimir em uma página A4 na horizontal, com os logotipos, o cabeçalho e o rodapé institucionais. A coluna de enfermeiros de 30h na noite par aparece nos meses com profissionais nessa jornada.

## Código

Aplicação estática, sem serviço de e-mail ou backend de registros. A pasta raiz contém todo o aplicativo. `core.js` concentra as regras e os cálculos; `excel.js` preenche o modelo Excel; `app.js` fornece cadastro, revisão e backup. JSZip está distribuído localmente com sua licença. PDF-lib também está distribuído localmente com sua licença. Não há dependências externas carregadas pelo navegador.

O logotipo original fornecido permanece em `logo-dante.svg`. Para regenerar o modelo, execute `build-report.mjs` com o caminho de saída do Excel de análise em um ambiente com Artifact Tool. Depois execute `prepare-template.py` com o diretório dos anexos originais e o caminho desse Excel. A etapa final também extrai os logotipos e o layout usados na prévia da FORM.


## Categorias e plantões

A Visão Geral separa técnicos, auxiliares e enfermeiros. A seção por plantão mostra Diurno A, Diurno B, Noturno A e Noturno B, com os indicadores de cada categoria. Cada taxa usa as horas previstas do próprio grupo; os totais continuam reconciliados com a FORM.

No cadastro mensal, escolha a categoria, o plantão A/B, o vínculo e o turno da jornada. A/B não é inferido de noite par/ímpar. Registros antigos são preservados em “Plantão não informado” até que você informe a equipe correta. Editar o profissional atualiza os indicadores e as ocorrências daquele mês.

Na Equipe, combine o filtro de categoria com o de plantão e a busca por nome. Por exemplo: Enfermeiros + Plantão Diurno A. Use “Limpar filtros” para voltar à lista completa. As divisões são preservadas ao copiar o mês, fazer backup ou exportar as bases de Equipe e Ocorrências no Excel.

“Colar lista” aceita as cinco colunas anteriores e uma sexta opcional, Plantão:

```text
Nome; Categoria; Regime; Turno; Horário; Plantão
Ana Exemplo; TE; estado; dia; 07:00 às 19:00; diurnoA
Bia Exemplo; ENF; estado; impar; 19:00 às 07:00; noturnoB
```

Códigos dos plantões: `diurnoA`, `diurnoB`, `noturnoA`, `noturnoB`.

## PDF e impressão da FORM

Em Modelos e critérios > FORM 022ENF.SEC, “Baixar PDF” gera somente o formulário selecionado, com os logotipos e a tabela institucional, em uma página A4 horizontal. O texto e as bordas permanecem vetoriais. “Imprimir FORM” abre a impressão do navegador mostrando somente esse formulário. A exportação do Excel continua disponível separadamente.

## Publicar e guardar no GitHub

O pacote `ucg-absenteismo-github.zip` contém o aplicativo com `index.html` na raiz, os logotipos, as bibliotecas locais, o modelo Excel vazio, os scripts e as instruções. Ele funciona com GitHub Pages sem instalação ou compilação.

1. Extraia o ZIP.
2. Envie o conteúdo extraído para um repositório seu no GitHub, preservando a pasta `vendor` e a pasta `tools`.
3. Em Settings > Pages, escolha “Deploy from a branch”, a branch `main` e a pasta `/(root)`.
4. Salve e abra o endereço apresentado pelo GitHub.

Os registros preenchidos ficam no navegador e não fazem parte do código. Para usar os mesmos dados em outro endereço ou aparelho, baixe o backup JSON no app atual e restaure-o no novo endereço. As versões hospedadas aqui e no GitHub não se sincronizam automaticamente. Não envie backups preenchidos ao repositório do aplicativo.

## Rodar esta cópia de desenvolvimento

Sem dependências para instalar:

```sh
python3 -m http.server 8000
```

Abra `http://localhost:8000`. No pacote para GitHub, o aplicativo fica na raiz: use `python3 -m http.server 8000`.

Para verificar as regras com Node 20 ou superior:

```sh
node --test tools/*.test.mjs
```

Os scripts de reconstrução do Excel são opcionais. Exigem os anexos originais, Python com lxml e o pacote `@oai/artifact-tool`. O app publicado já inclui o modelo pronto.
