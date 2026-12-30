# Horror Place

Jogo de terror em primeira pessoa no navegador (Three.js, com visual PS1 opcional no menu). Você caça mitos e entrou numa escola abandonada atrás da lenda de Dona Dalva, a merendeira que a cidade acredita ter sido acusada injustamente. O portão travou: ache 4 fusíveis, religue a energia na zeladoria e fuja pela entrada sem que ela te pegue. O final muda conforme o que você achar: a confissão da turma 105 conta uma história, e o diário do Caio, na diretoria, conta a verdadeira.

O jogo abre em inglês; o português está no menu, em *Language*. Os textos ficam nas duas línguas, lado a lado: `T('português', 'english')`.

    npm install
    npm run dev      # joga em http://localhost:5173
    npm test         # valida o mapa e o sorteio dos itens
    npm run build    # versão estática em dist/

| Arquivo | O que tem |
| --- | --- |
| `src/map.js` | planta, portas, armários, móveis, visão e caminhos (sem Three.js) |
| `src/i18n.js` | idioma: inglês por padrão, português no menu |
| `src/world.js` | paredes, portas, luzes, itens, bilhetes e colisão |
| `src/furnish.js` | móveis e decoração de cada sala |
| `src/ruin.js` | sinais de abandono: mofo, hera, goteiras, entulho, pichações |
| `src/intro.js` | abertura: cenas, legendas e a fachada da escola |
| `src/monster.js` | modelo e IA da Dona Dalva (velocidades, visão, audição) |
| `src/dalva.js` | rosto com mandíbula móvel, cabelo, garras e trapos dela |
| `src/scares.js` | sustos avulsos: armário, lâmpadas, porta que bate, aparição |
| `src/rat.js` | rato que atravessa o caminho de vez em quando |
| `src/player.js` | movimento, fôlego, lanterna e barulho dos passos |
| `src/audio.js` | sons, sintetizados |
| `src/voices/` | frases dos alunos em sussurro (vozes Luciana e Samantha do macOS, processadas), em `pt/` e `en/` |
| `src/creak.js` | síntese dos rangidos (portas, armários) e da voz dela |
| `src/fonts.js` | letras de mão dos quadros, cartazes e bilhetes |
| `src/textures.js` | texturas em canvas, com relevo e aspereza |
| `src/retro.js` | materiais e pós-processamento (oclusão, bloom, modo PS1) |
| `src/dust.js` | poeira no facho da lanterna |
| `src/main.js` | estados do jogo, interação, HUD e loop |
