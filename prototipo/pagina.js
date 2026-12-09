const chave = 'andrade-coelho-prioridades-v1';
const porId = (id) => document.getElementById(id);
const estado = { votos: {}, comentarios: {}, sugestoes: [], geral: '' };
const lista = porId('lista');
const busca = porId('busca');
const filtroCategoria = porId('filtro-categoria');
const filtroNota = porId('filtro-nota');
const dialogo = porId('sugestao');
const formulario = porId('form-sugestao');
const status = porId('status');
const prioridades = modelo.prioridades.map((nome, nota) => nota ? '★'.repeat(nota) + '☆'.repeat(3 - nota) + ' ' + nome : nome);
const abertos = new Set(['imoveis']);

function informarFalhaLocal() {
  porId('armazenamento').textContent = 'Armazenamento indisponível. Baixe suas respostas antes de sair.';
}

try {
  const salvo = localStorage.getItem(chave);
  if (salvo) Object.assign(estado, JSON.parse(salvo));
} catch {
  informarFalhaLocal();
}

function salvar() {
  try {
    localStorage.setItem(chave, JSON.stringify(estado));
  } catch {
    informarFalhaLocal();
  }
}

function elemento(tipo, conteudo, classe) {
  const el = document.createElement(tipo);
  if (conteudo) el.textContent = conteudo;
  if (classe) el.className = classe;
  return el;
}

function termo(texto) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

function fontesDe(categoria) {
  return modelo.fontes(categoria, estado.sugestoes);
}

function notaVisivel(id) {
  if (!filtroNota.value) return true;
  if (filtroNota.value === 'pendente') return estado.votos[id] === undefined;
  return estado.votos[id] === Number(filtroNota.value);
}

function criarFonte(fonte) {
  const linha = elemento('article', null, 'fonte');
  const descricao = elemento('div');
  const titulo = elemento('h3', fonte.nome);
  titulo.id = 'fonte-' + fonte.id;
  descricao.append(titulo);
  if (fonte.descricao) descricao.append(elemento('p', fonte.descricao));
  const [tipo, detalhe, referencia] = custosFontes[fonte.id] ??
    ['variavel', 'Fonte sugerida. As condições de acesso e custo precisam ser verificadas.'];
  const etiquetas = elemento('div', undefined, 'etiquetas-fonte');
  if (custosFontes[fonte.id]) etiquetas.append(elemento('span', fonte.acesso, 'acesso'));
  etiquetas.append(elemento('span', rotulosCusto[tipo], 'acesso custo-' + tipo));
  descricao.append(etiquetas);
  const explicacao = elemento('p', detalhe);
  if (referencia) {
    const link = elemento('a', 'Ver referência', 'referencia-custo');
    link.href = referencia;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    explicacao.append(' ', link);
  }
  descricao.append(explicacao);
  if (fonte.link) {
    const url = new URL(fonte.link);
    if (['https:', 'http:'].includes(url.protocol)) {
      const acesso = elemento('p');
      const link = elemento('a', 'Abrir referência');
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      acesso.append(link);
      descricao.append(acesso);
    }
  }

  const rotulo = elemento('label', 'Prioridade');
  const nota = elemento('select');
  nota.setAttribute('aria-label', 'Prioridade de ' + fonte.nome);
  nota.add(new Option('Selecione a prioridade', ''));
  for (const valor of [3, 2, 1, 0]) nota.add(new Option(prioridades[valor], String(valor)));
  nota.value = String(estado.votos[fonte.id] ?? '');
  nota.addEventListener('change', () => {
    if (nota.value === '') delete estado.votos[fonte.id];
    else estado.votos[fonte.id] = Number(nota.value);
    salvar();
    atualizarResumo();
    status.textContent = fonte.nome + (nota.value === '' ? '. Classificação removida.' : '. ' + prioridades[Number(nota.value)] + '.');
    if (!notaVisivel(fonte.id)) {
      renderizar();
      filtroNota.focus();
    }
  });
  rotulo.append(nota);

  const comentario = elemento('details', null, 'comentario-fonte');
  const legenda = elemento('summary', estado.comentarios[fonte.id] ? 'Editar comentário' : 'Comentar');
  const campo = elemento('textarea');
  campo.rows = 2;
  campo.maxLength = 1000;
  campo.setAttribute('aria-label', 'Comentário sobre ' + fonte.nome);
  campo.placeholder = 'Comente a utilidade ou as limitações da fonte.';
  campo.value = estado.comentarios[fonte.id] ?? '';
  campo.addEventListener('input', () => {
    if (campo.value.trim()) estado.comentarios[fonte.id] = campo.value;
    else delete estado.comentarios[fonte.id];
    legenda.textContent = estado.comentarios[fonte.id] ? 'Editar comentário' : 'Comentar';
    salvar();
  });
  comentario.append(legenda, campo);
  linha.append(descricao, rotulo, comentario);
  return linha;
}

function renderizar() {
  const pesquisa = termo(busca.value);
  const filtrando = Boolean(pesquisa || filtroCategoria.value || filtroNota.value);
  const grupos = document.createDocumentFragment();

  for (const categoria of catalogo) {
    if (filtroCategoria.value && categoria.id !== filtroCategoria.value) continue;
    const fontes = fontesDe(categoria).filter((fonte) => {
      const texto = [fonte.nome, fonte.descricao, fonte.acesso, categoria.nome].join(' ');
      return termo(texto).includes(pesquisa) && notaVisivel(fonte.id);
    });
    if (!fontes.length) continue;

    const grupo = elemento('details', null, 'grupo');
    grupo.open = filtrando || abertos.has(categoria.id);
    grupo.addEventListener('toggle', () => {
      if (filtrando) return;
      if (grupo.open) abertos.add(categoria.id);
      else abertos.delete(categoria.id);
    });
    const cabecalho = elemento('summary', categoria.nome);
    const total = fontes.length;
    cabecalho.append(elemento('span', total + (total === 1 ? ' fonte' : ' fontes'), 'grupo-contagem'));
    grupo.append(cabecalho);
    if (categoria.nota) grupo.append(elemento('p', categoria.nota, 'nota-grupo'));
    for (const fonte of fontes) grupo.append(criarFonte(fonte));
    grupos.append(grupo);
  }

  porId('sem-resultados').hidden = grupos.childElementCount > 0;
  lista.replaceChildren(grupos);
  atualizarResumo();
}

function atualizarResumo() {
  const [semNota, baixa, proxima, essencial] = modelo.resumo(estado);
  const classificadas = baixa + proxima + essencial;
  const total = catalogo.reduce((soma, categoria) => soma + categoria.fontes.length, estado.sugestoes.length);
  porId('progresso').textContent = classificadas + ' de ' + total + ' fontes classificadas';
  porId('resumo').replaceChildren(
    elemento('span', essencial + ' essenciais'),
    elemento('span', proxima + ' para próxima etapa'),
    elemento('span', baixa + ' de baixa prioridade'),
    elemento('span', semNota + ' sem condições de avaliar'),
    elemento('span', (total - classificadas - semNota) + ' pendentes'),
  );
}

for (const categoria of catalogo) {
  filtroCategoria.add(new Option(categoria.nome, categoria.id));
  porId('categoria-sugestao').add(new Option(categoria.nome, categoria.id));
}

const comentarioGeral = porId('comentario-geral');
comentarioGeral.value = estado.geral;
comentarioGeral.addEventListener('input', () => {
  estado.geral = comentarioGeral.value;
  salvar();
});

busca.addEventListener('input', renderizar);
filtroCategoria.addEventListener('change', renderizar);
filtroNota.addEventListener('change', renderizar);
porId('abrir-sugestao').addEventListener('click', () => {
  porId('erro-sugestao').hidden = true;
  dialogo.showModal();
});
porId('fechar-sugestao').addEventListener('click', () => dialogo.close());

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const nova = modelo.sugestao(Object.fromEntries(new FormData(formulario)));
  const erro = porId('erro-sugestao');
  if (!nova) {
    erro.textContent = 'Preencha o nome, a categoria e a prioridade.';
    erro.hidden = false;
    return;
  }

  if (nova.link && !/^https?:\/\//i.test(nova.link)) {
    erro.textContent = 'Use um link que comece com http:// ou https://.';
    erro.hidden = false;
    return;
  }

  const id = 'sugestao-' + crypto.randomUUID();
  estado.sugestoes.push({ id, nome: nova.nome, categoria: nova.categoria, descricao: nova.descricao, link: nova.link });
  estado.votos[id] = nova.nota;
  if (nova.comentario) estado.comentarios[id] = nova.comentario;
  abertos.add(nova.categoria);
  busca.value = '';
  filtroCategoria.value = nova.categoria;
  filtroNota.value = '';
  salvar();
  formulario.reset();
  dialogo.close();
  renderizar();
  const titulo = porId('fonte-' + id);
  titulo.tabIndex = -1;
  titulo.focus();
  status.textContent = 'Fonte adicionada. ' + nova.nome + '.';
});

porId('exportar').addEventListener('click', () => {
  const relatorio = modelo.relatorio(estado);
  const arquivo = new Blob([JSON.stringify(relatorio, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(arquivo);
  const link = elemento('a');
  link.href = url;
  link.download = 'avaliacao-fontes-andrade-coelho.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = 'Relatório da avaliação do escritório preparado para download.';
});

renderizar();
