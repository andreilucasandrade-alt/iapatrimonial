const modelo = {
  prioridades: ['Não consigo avaliar', 'Baixa prioridade', 'Útil em uma próxima etapa', 'Essencial'],

  resumo({ votos }) {
    const totais = [0, 0, 0, 0];
    for (const nota of Object.values(votos)) {
      if ([0, 1, 2, 3].includes(nota)) totais[nota]++;
    }
    return totais;
  },

  sugestao(campos) {
    const nome = campos.nome.trim();
    const nota = Number(campos.nota);
    if (!nome || ![1, 2, 3].includes(nota) ||
        !catalogo.some(({ id }) => id === campos.categoria)) return null;

    return {
      nome, categoria: campos.categoria, nota,
      link: (campos.link ?? '').trim(),
      descricao: (campos.descricao ?? '').trim(),
      comentario: (campos.comentario ?? '').trim(),
    };
  },

  fontes(categoria, sugestoes) {
    const originais = categoria.fontes.map(([id, nome, descricao, acesso]) => ({ id, nome, descricao, acesso }));
    const sugeridas = sugestoes.filter((fonte) => fonte.categoria === categoria.id)
      .map((fonte) => ({ ...fonte, acesso: 'Fonte sugerida', sugerida: true }));
    return originais.concat(sugeridas);
  },

  relatorio(estado) {
    const avaliacao = catalogo.flatMap((categoria) => this.fontes(categoria, estado.sugestoes).map((fonte) => {
      const nota = estado.votos[fonte.id];
      return {
        id: fonte.id,
        fonte: fonte.nome,
        categoria: categoria.nome,
        nota: nota > 0 ? nota : null,
        classificacao: this.prioridades[nota] ?? 'Pendente',
        custo: rotulosCusto[custosFontes[fonte.id]?.[0] ?? 'variavel'],
        comentario: estado.comentarios[fonte.id] ?? '',
        ...(fonte.sugerida && { sugerida: true, descricao: fonte.descricao ?? '', link: fonte.link ?? '' }),
      };
    }));
    const [semCondicoesDeAvaliar, baixaPrioridade, proximaEtapa, essenciais] = this.resumo(estado);
    return {
      escritorio: 'Andrade & Coelho Advogados Associados',
      comentarioGeral: estado.geral,
      resumo: {
        essenciais, proximaEtapa, baixaPrioridade, semCondicoesDeAvaliar,
        pendentes: avaliacao.length - essenciais - proximaEtapa - baixaPrioridade - semCondicoesDeAvaliar,
      },
      avaliacao,
    };
  },
};
