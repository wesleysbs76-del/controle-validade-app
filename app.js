const CHAVES = {
  intro: "controle_intro_vista_v1",
  validades: "controle_validades_v1",
  tarefas: "controle_tarefas_ck_v1",
  anotacoes: "controle_anotacoes_v1"
};

const SETORES = [
  "Açougue",
  "Frios",
  "Padaria",
  "Hortifruti",
  "Cozinha",
  "Depósito",
  "Estacionamento",
  "Refeitório",
  "Frente de Caixa",
  "Salão de Vendas",
  "Almoxarifado",
  "Sobreloja",
  "Casa de Maquinas",
  "Trocas",
  "Câmara e Contêiner",
  "Elevadores"
];

const FUNCOES = [
  "Colaborador",
  "Encarregado",
  "Gerente",
  "Gestor",
  "Nutricionista",
  "Subencarregado"
];

const ATALHOS = [
  "Armário", "Atendimento", "Balança",
  "Balcão", "Bebedouro", "Caixa plástica",
  "Câmara fria", "Depósito de matéria-prima", "Equipamento",
  "Freezer", "Geladeira", "Lixeira",
  "Mesa", "Organização", "Parede",
  "Pia", "Porta", "Sala de produção",
  "Teto", "EPI", "Vencido ou mofado",
  "Outros"
];

const estado = {
  areaAtual: "VISTORIA",
  funcaoAtual: "Gerente",
  notifAtiva: true,
  notifHorario: "Imediato (assim que resolver)",
  notifTelefone: "",
  setorAtual: "",
  atalhosMarcados: [],
  fotoTarefa: "",
  abaRetorno: "pendente",
  retornoOrigem: "VISTORIA",
  alvoRetorno: null,
  fotoAnotacao: "",
  rascunhoAnotacoes: []
};

function lerLista(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave) || "[]");
  } catch (_) {
    return [];
  }
}

function salvarLista(chave, lista) {
  localStorage.setItem(chave, JSON.stringify(lista));
}

function irParaTela(nomeTela) {
  document.querySelectorAll("[data-tela]").forEach(function (sec) {
    sec.classList.toggle("ativa", sec.getAttribute("data-tela") === nomeTela);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function lerArquivoBase64(event, callback) {
  const arquivo = event.target.files && event.target.files[0];
  if (!arquivo) return;
  const leitor = new FileReader();
  leitor.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement("canvas");
      const maxLargura = 720;
      const escala = img.width > maxLargura ? maxLargura / img.width : 1;
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.src = e.target.result;
  };
  leitor.readAsDataURL(arquivo);
  event.target.value = "";
}

/* Introdução (3 telas) */
const carrossel = document.getElementById("carrosselIntro");
const pontos = document.querySelectorAll("#indicadoresIntro .ponto");
const btnAvancarIntro = document.getElementById("btnAvancarIntro");
let slideAtual = 0;

if (carrossel) {
  carrossel.addEventListener("scroll", function () {
    const largura = carrossel.clientWidth || 1;
    slideAtual = Math.min(2, Math.max(0, Math.round(carrossel.scrollLeft / largura)));
    pontos.forEach(function (p, i) {
      p.classList.toggle("ativo", i === slideAtual);
    });
    if (btnAvancarIntro) {
      btnAvancarIntro.textContent = slideAtual === 2 ? "Começar" : "Próximo";
    }
  });
}

function avancarIntro() {
  if (slideAtual < 2 && carrossel) {
    carrossel.scrollTo({ left: (slideAtual + 1) * carrossel.clientWidth, behavior: "smooth" });
    return;
  }
  localStorage.setItem(CHAVES.intro, "sim");
  irParaTela("menu");
}

/* Controle de Validade */
function preencherSelectsSetores() {
  const valSetor = document.getElementById("valSetor");
  const filtroSetor = document.getElementById("filtroSetorVal");
  if (valSetor) {
    valSetor.innerHTML = SETORES.map(function (s) {
      return '<option value="' + s + '">' + s + "</option>";
    }).join("");
  }
  if (filtroSetor) {
    filtroSetor.innerHTML =
      '<option value="">Todos os setores</option>' +
      SETORES.map(function (s) {
        return '<option value="' + s + '">' + s + "</option>";
      }).join("");
  }
}

function avisoFotoCodigo(event) {
  const arquivo = event.target.files && event.target.files[0];
  if (arquivo) {
    alert("Foto selecionada. Digite ou confirme o código no campo abaixo.");
  }
  event.target.value = "";
}

function limparCampoCodigo() {
  const campo = document.getElementById("valCodigo");
  if (campo) {
    campo.value = "";
    campo.focus();
  }
}

function somarDiasValidade(dias) {
  const dt = new Date();
  dt.setDate(dt.getDate() + dias);
  const iso = dt.toISOString().slice(0, 10);
  document.getElementById("valData").value = iso;
}

function continuarValidade() {
  const codigo = document.getElementById("valCodigo").value.trim();
  if (!codigo) {
    alert("Bipe ou digite o código primeiro.");
    return;
  }
  const extras = document.getElementById("valCamposExtras");
  const btn = document.getElementById("btnValContinuar");
  if (extras.hidden) {
    extras.hidden = false;
    btn.textContent = "Salvar Validade";
    return;
  }
  const descricao = document.getElementById("valDescricao").value.trim();
  const setor = document.getElementById("valSetor").value;
  const data = document.getElementById("valData").value;
  if (!descricao || !data) {
    alert("Preencha a descrição e a data de validade.");
    return;
  }
  const lista = lerLista(CHAVES.validades);
  lista.unshift({ codigo: codigo, descricao: descricao, setor: setor, data: data });
  salvarLista(CHAVES.validades, lista);

  document.getElementById("valCodigo").value = "";
  document.getElementById("valDescricao").value = "";
  document.getElementById("valData").value = "";
  extras.hidden = true;
  btn.textContent = "Continuar";
  filtrarValidades();
}

function alternarFiltroSetorValidade() {
  const box = document.getElementById("boxFiltroSetorVal");
  const btn = document.getElementById("btnToggleFiltroSetorVal");
  box.hidden = !box.hidden;
  btn.textContent = box.hidden ? "▢" : "▣";
}

function formatarDataBr(iso) {
  if (!iso) return "";
  return iso.split("-").reverse().join("/");
}

function filtrarValidades() {
  const inicio = document.getElementById("valDataInicio").value;
  const fim = document.getElementById("valDataFim").value;
  const setorFiltro = document.getElementById("filtroSetorVal").value;
  const corpo = document.getElementById("valTabelaCorpo");

  const itens = lerLista(CHAVES.validades).filter(function (item) {
    if (inicio && item.data < inicio) return false;
    if (fim && item.data > fim) return false;
    if (setorFiltro && item.setor !== setorFiltro) return false;
    return true;
  });

  if (!itens.length) {
    corpo.innerHTML = '<tr><td colspan="3">Nenhum produto encontrado para este filtro.</td></tr>';
    return;
  }

  corpo.innerHTML = itens.map(function (it) {
    return (
      "<tr>" +
      "<td>" + formatarDataBr(it.data) + "</td>" +
      "<td>" + it.descricao + "</td>" +
      "<td>" + it.codigo + "</td>" +
      "</tr>"
    );
  }).join("");
}

function limparFiltroValidades() {
  document.getElementById("valDataInicio").value = "";
  document.getElementById("valDataFim").value = "";
  document.getElementById("filtroSetorVal").value = "";
  document.getElementById("valTabelaCorpo").innerHTML =
    '<tr><td colspan="3">Selecione as datas e clique em Filtrar.</td></tr>';
}

function exportarValidadeCsv() {
  const itens = lerLista(CHAVES.validades);
  if (!itens.length) {
    alert("Nenhum registro de validade salvo ainda.");
    return;
  }
  const linhas = ["Validade;Produto;Codigo;Setor"].concat(
    itens.map(function (i) {
      return [formatarDataBr(i.data), i.descricao, i.codigo, i.setor].join(";");
    })
  );
  const blob = new Blob(["\uFEFF" + linhas.join("\(\r\\)n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "validades.csv";
  a.click();
}

function compartilharValidades() {
  const itens = lerLista(CHAVES.validades);
  if (!itens.length) {
    alert("Nenhum registro de validade salvo ainda.");
    return;
  }
  const texto = itens.map(function (i) {
    return "• " + formatarDataBr(i.data) + " | " + i.descricao + " (" + i.codigo + ")";
  }).join("\n");
  if (navigator.share) {
    navigator.share({ title: "Relatório de Validades", text: texto }).catch(function () {});
  } else {
    alert(texto);
  }
}

/* Checklist: subtelas de entrada */
function abrirOpcoesArea(area) {
  estado.areaAtual = area;
  const mapa = {
    VISTORIA: { dir: "Vistoria", botao: "+ Fazer Vistoria" },
    INSPECAO: { dir: "Inspeção Loja", botao: "+ Fazer Inspeção" },
    ANOTACOES: { dir: "Anotações", botao: "+ Fazer Anotação" }
  };
  const info = mapa[area] || mapa.VISTORIA;
  document.getElementById("ckOpcoesTituloDir").textContent = info.dir;
  document.getElementById("btnCkAcaoPrincipal").textContent = info.botao;
  irParaTela("ck-opcoes");
}

function avancarDeOpcoes() {
  if (estado.areaAtual === "ANOTACOES") {
    estado.rascunhoAnotacoes = [];
    removerFotoAnotacao();
    renderizarGradeSetoresAnotacao();
    irParaTela("anot-setor");
    return;
  }
  const rotulo = estado.areaAtual === "INSPECAO" ? "Inspeção Loja" : "Vistoria";
  document.getElementById("ckFuncaoTituloDir").textContent = rotulo;
  renderizarGradeFuncoes();
  irParaTela("ck-funcao");
}

function alternarCamposNotif() {
  const ativo = document.getElementById("ckNotifAtiva").checked;
  document.getElementById("ckNotifCampos").hidden = !ativo;
}

function renderizarGradeFuncoes() {
  const grid = document.getElementById("gridFuncoes");
  grid.innerHTML = FUNCOES.map(function (f) {
    return (
      '<button type="button" class="btn-grade" onclick="selecionarFuncao(\'' + f + '\')">' +
      "👤 " + f +
      "</button>"
    );
  }).join("");
}

function selecionarFuncao(funcao) {
  estado.funcaoAtual = funcao;
  estado.notifAtiva = document.getElementById("ckNotifAtiva").checked;
  estado.notifHorario = document.getElementById("ckNotifHorario").value;
  estado.notifTelefone = document.getElementById("ckNotifTelefone").value.trim();

  const titulo = estado.areaAtual === "INSPECAO" ? "Inspeção Loja" : "Vistoria";
  document.getElementById("ckSetoresTituloEsq").textContent = titulo;
  document.getElementById("ckSetoresFuncaoDir").textContent = "👤 " + funcao;
  renderizarGradeSetoresVistoria();
  irParaTela("ck-setores");
}

function renderizarGradeSetoresVistoria() {
  const grid = document.getElementById("gridSetoresVistoria");
  grid.innerHTML = SETORES.map(function (setor) {
    return (
      '<button type="button" class="btn-grade" onclick="abrirSetorTarefa(\'' + setor + '\')">' +
      setor +
      "</button>"
    );
  }).join("");
}

function abrirSetorTarefa(setor) {
  estado.setorAtual = setor;
  estado.atalhosMarcados = [];
  limparFotoTarefa();
  document.getElementById("ckTarefaTexto").value = "";
  document.getElementById("ckTarefaSetorNome").textContent = setor;
  document.getElementById("ckTarefaTituloEsq").textContent =
    estado.areaAtual === "INSPECAO" ? "Inspeção do Setor" : "Vistoria do Setor";
  renderizarAtalhosRapidos();
  atualizarListaTarefasSetor();
  irParaTela("ck-tarefa");
}

function renderizarAtalhosRapidos() {
  const grid = document.getElementById("gridAtalhosRapidos");
  grid.innerHTML = ATALHOS.map(function (atalho) {
    const ativo = estado.atalhosMarcados.includes(atalho) ? " ativo" : "";
    return (
      '<button type="button" class="btn-atalho' + ativo + '" onclick="alternarAtalho(\'' + atalho + '\')">' +
      atalho +
      "</button>"
    );
  }).join("");
}

function alternarAtalho(atalho) {
  if (estado.atalhosMarcados.includes(atalho)) {
    estado.atalhosMarcados = estado.atalhosMarcados.filter(function (a) { return a !== atalho; });
  } else {
    estado.atalhosMarcados.push(atalho);
  }
  renderizarAtalhosRapidos();
}

function abrirSeletorFotoTarefa(usarCamera) {
  document.getElementById("btnTarefaSemFoto").classList.remove("ativo-nao");
  document.getElementById("btnTarefaCamera").classList.toggle("ativo", usarCamera);
  document.getElementById("btnTarefaGaleria").classList.toggle("ativo", !usarCamera);
  document.getElementById(usarCamera ? "inputTarefaCamera" : "inputTarefaGaleria").click();
}

function lerFotoTarefa(event) {
  lerArquivoBase64(event, function (base64) {
    estado.fotoTarefa = base64;
    const img = document.getElementById("previewFotoTarefa");
    img.src = base64;
    img.hidden = false;
  });
}

function limparFotoTarefa() {
  estado.fotoTarefa = "";
  const img = document.getElementById("previewFotoTarefa");
  img.src = "";
  img.hidden = true;
  document.getElementById("btnTarefaCamera").classList.remove("ativo");
  document.getElementById("btnTarefaGaleria").classList.remove("ativo");
  document.getElementById("btnTarefaSemFoto").classList.add("ativo-nao");
}

function adicionarTarefaSetor() {
  const texto = document.getElementById("ckTarefaTexto").value.trim();
  if (!estado.atalhosMarcados.length && !texto && !estado.fotoTarefa) {
    alert("Marque um atalho, digite o que precisa arrumar ou adicione uma foto.");
    return;
  }

  const tarefas = lerLista(CHAVES.tarefas);
  tarefas.unshift({
    id: "TAR-" + Date.now(),
    origem: estado.areaAtual,
    setor: estado.setorAtual,
    solicitante: estado.funcaoAtual,
    dataHora: new Date().toLocaleString("pt-BR"),
    atalhos: estado.atalhosMarcados.slice(),
    descricao: texto,
    fotoAntes: estado.fotoTarefa,
    fotoDepois: "",
    obsRetorno: "",
    status: "pendente",
    telefone: estado.notifAtiva ? estado.notifTelefone : ""
  });
  salvarLista(CHAVES.tarefas, tarefas);

  estado.atalhosMarcados = [];
  document.getElementById("ckTarefaTexto").value = "";
  limparFotoTarefa();
  renderizarAtalhosRapidos();
  atualizarListaTarefasSetor();
}

function atualizarListaTarefasSetor() {
  const tarefas = lerLista(CHAVES.tarefas).filter(function (t) {
    return t.origem === estado.areaAtual && t.setor === estado.setorAtual && t.status === "pendente";
  });
  document.getElementById("ckTarefaContador").textContent = tarefas.length + " item(ns)";
  const container = document.getElementById("listaTarefasLancadasSetor");
  container.innerHTML = tarefas.map(function (t, i) {
    const tags = t.atalhos.length ? "[" + t.atalhos.join(", ") + "] " : "";
    return '<div class="card-retorno"><strong>' + (i + 1) + ". " + tags + "</strong>" + (t.descricao || "") + "</div>";
  }).join("");
}

function concluirSetorAtual() {
  const texto = document.getElementById("ckTarefaTexto").value.trim();
  if (estado.atalhosMarcados.length || texto || estado.fotoTarefa) {
    adicionarTarefaSetor();
  }
  irParaTela("ck-setores");
}

function terminarVistoriaDepois() {
  irParaTela("checklist");
}

function finalizarVistoriaCompleta() {
  abrirRetorno(estado.areaAtual);
}

/* Retorno Vistoria e Retorno Inspeção */
function abrirRetorno(origem) {
  estado.retornoOrigem = origem;
  const titulo = origem === "INSPECAO" ? "Retorno Inspeção" : "Retorno Vistoria";
  document.getElementById("ckRetornoTituloEsq").textContent = titulo;
  document.getElementById("ckRetornoTituloDir").textContent = titulo;
  document.getElementById("ckRetornoSetoresTxt").innerHTML =
    "<strong>Setores liberados para você:</strong> " + SETORES.join(", ");
  trocarAbaRetorno("pendente");
  irParaTela("ck-retorno");
}

function trocarAbaRetorno(aba) {
  estado.abaRetorno = aba;
  document.getElementById("abaRetPendente").classList.toggle("ativa", aba === "pendente");
  document.getElementById("abaRetResolvido").classList.toggle("ativa", aba === "resolvido");
  renderizarCardsRetorno();
}

function renderizarCardsRetorno() {
  const container = document.getElementById("listaCardsRetorno");
  const itens = lerLista(CHAVES.tarefas).filter(function (t) {
    return t.origem === estado.retornoOrigem && t.status === estado.abaRetorno;
  });

  if (!itens.length) {
    container.innerHTML =
      '<div class="box-tracejado">' +
      (estado.abaRetorno === "pendente" ? "Nenhuma pendência em aberto." : "Nenhum item resolvido ainda.") +
      "</div>";
    return;
  }

  container.innerHTML = itens.map(function (it) {
    const tags = it.atalhos.length ? "[" + it.atalhos.join(", ") + "] " : "";
    const resolvido = it.status === "resolvido";
    const imgAntes = it.fotoAntes
           ? '<small class="label-micro">Antes:</small><img src="' + it.fotoAntes + '" class="preview-img espaco-baixo" alt="Antes">'
      : "";

    if (!resolvido) {
      return (
        '<div class="card-retorno">' +
          '<div class="card-topo-selos">' +
            "<strong>📍 " + it.setor + "</strong>" +
            '<div><span class="selo pendente">Pendente</span> <span class="selo">Resolvido</span></div>' +
          "</div>" +
          '<small class="texto-setores-liberados">Solicitado por: ' + it.solicitante + " (" + it.dataHora + ")</small>" +
          '<p class="label-menor">' + tags + (it.descricao || "Verificar item") + "</p>" +
          imgAntes +
          '<textarea id="obsRet_' + it.id + '" class="textarea-padrao" placeholder="Digite uma resposta ou observação do retorno (opcional)..."></textarea>' +
          '<div class="box-opcoes-envio">' +
            '<label><input type="checkbox" id="chkNotif_' + it.id + '"><span>Enviar apenas notificação rápida de que já foi resolvido</span></label>' +
            '<label><input type="checkbox" id="chkComp_' + it.id + '"><span>Compartilhar foto e observação com quem solicitou</span></label>' +
          "</div>" +
          '<button type="button" class="btn-verde" onclick="iniciarConclusaoRetorno(\'' + it.id + '\', true)">📷 Tirar Foto e Finalizar Tarefa</button>' +
          '<button type="button" class="btn-claro sem-margem" onclick="iniciarConclusaoRetorno(\'' + it.id + '\', false)">🖼️ Buscar Foto na Galeria</button>' +
        "</div>"
      );
    }

    const imgDepois = it.fotoDepois
      ? '<small class="label-micro">Depois:</small><img src="' + it.fotoDepois + '" class="preview-img" alt="Depois">'
      : "";

    return (
      '<div class="card-retorno resolvido">' +
        '<div class="card-topo-selos">' +
          "<strong>📍 " + it.setor + "</strong>" +
          '<div><span class="selo">Pendente</span> <span class="selo resolvido">Resolvido</span></div>' +
        "</div>" +
        '<small class="texto-setores-liberados">Solicitado por: ' + it.solicitante + " (" + it.dataHora + ")</small>" +
        '<p class="label-menor">' + tags + (it.descricao || "Verificar item") + "</p>" +
        imgAntes +
        imgDepois +
        (it.obsRetorno ? '<p class="texto-apoio espaco-topo-pequeno"><strong>Obs:</strong> ' + it.obsRetorno + "</p>" : "") +
      "</div>"
    );
  }).join("");
}

function iniciarConclusaoRetorno(idTarefa, usarCamera) {
  const obsEl = document.getElementById("obsRet_" + idTarefa);
  estado.alvoRetorno = {
    id: idTarefa,
    obs: obsEl ? obsEl.value.trim() : "",
    notifRapida: Boolean(document.getElementById("chkNotif_" + idTarefa)?.checked),
    compartilhar: Boolean(document.getElementById("chkComp_" + idTarefa)?.checked)
  };
  document.getElementById(usarCamera ? "inputRetornoCamera" : "inputRetornoGaleria").click();
}

function lerFotoRetorno(event) {
  if (!estado.alvoRetorno) return;
  const alvo = estado.alvoRetorno;
  lerArquivoBase64(event, function (base64) {
    const tarefas = lerLista(CHAVES.tarefas);
    const item = tarefas.find(function (t) { return t.id === alvo.id; });
    if (item) {
      item.status = "resolvido";
      item.fotoDepois = base64;
      item.obsRetorno = alvo.obs;
      salvarLista(CHAVES.tarefas, tarefas);
    }
    estado.alvoRetorno = null;
    renderizarCardsRetorno();
  });
}

/* Anotações (exclusiva de Fazer Anotação -> Relatório Anotações) */
function renderizarGradeSetoresAnotacao() {
  const grid = document.getElementById("gridSetoresAnotacao");
  grid.innerHTML = SETORES.map(function (setor) {
    return (
      '<button type="button" class="btn-grade" onclick="abrirFormAnotacao(\'' + setor + '\')">' +
      setor +
      "</button>"
    );
  }).join("");
}

function abrirFormAnotacao(setor) {
  estado.setorAtual = setor;
  document.getElementById("anotSetorAtualNome").textContent = setor;
  document.getElementById("anotTexto").value = "";
  renderizarRascunhoAnotacoes();
  irParaTela("anot-form");
}

function lerFotoAnotacao(event) {
  lerArquivoBase64(event, function (base64) {
    estado.fotoAnotacao = base64;
    document.getElementById("anotPreviewImg").src = base64;
    document.getElementById("anotPreviewBox").hidden = false;
  });
}

function removerFotoAnotacao() {
  estado.fotoAnotacao = "";
  const img = document.getElementById("anotPreviewImg");
  if (img) img.src = "";
  const box = document.getElementById("anotPreviewBox");
  if (box) box.hidden = true;
}

function acrescentarAnotacao() {
  const campo = document.getElementById("anotTexto");
  const texto = campo.value.trim();
  if (!texto && !estado.fotoAnotacao) {
    alert("Digite uma observação ou adicione uma foto.");
    return;
  }
  estado.rascunhoAnotacoes.push({
    setor: estado.setorAtual,
    texto: texto,
    foto: estado.fotoAnotacao,
    hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
  });
  campo.value = "";
  removerFotoAnotacao();
  renderizarRascunhoAnotacoes();
}

function renderizarRascunhoAnotacoes() {
  document.getElementById("anotQtd").textContent = String(estado.rascunhoAnotacoes.length);
  const box = document.getElementById("anotListaRascunho");
  if (!estado.rascunhoAnotacoes.length) {
    box.className = "box-tracejado";
    box.textContent = "Nenhuma observação adicionada ainda. Digite acima e clique em + Acrescentar Anotação.";
    return;
  }
  box.className = "lista-cards";
  box.innerHTML = estado.rascunhoAnotacoes.map(function (it, i) {
    return (
      '<div class="bloco-branco sem-margem">' +
        "<strong>" + (i + 1) + ". 📍 " + it.setor + " (" + it.hora + ")</strong>" +
        (it.texto ? '<p class="texto-apoio espaco-topo-pequeno">' + it.texto + "</p>" : "") +
        (it.foto ? '<img src="' + it.foto + '" class="preview-img" alt="Foto anotação">' : "") +
      "</div>"
    );
  }).join("");
}

function finalizarRelatorioAnotacoes() {
  const textoPendente = document.getElementById("anotTexto").value.trim();
  if (textoPendente || estado.fotoAnotacao) {
    acrescentarAnotacao();
  }
  if (!estado.rascunhoAnotacoes.length) {
    alert("Adicione pelo menos uma observação antes de finalizar.");
    return;
  }
  const relatorios = lerLista(CHAVES.anotacoes);
  relatorios.unshift({
    id: "REL-" + Date.now(),
    dataHora: new Date().toLocaleString("pt-BR"),
    itens: estado.rascunhoAnotacoes.slice()
  });
  salvarLista(CHAVES.anotacoes, relatorios);
  estado.rascunhoAnotacoes = [];
  abrirRelatorioAnotacoes();
}

function abrirRelatorioAnotacoes() {
  const lista = lerLista(CHAVES.anotacoes);
  const container = document.getElementById("listaRelatoriosAnotacoes");
  if (!lista.length) {
    container.innerHTML = '<div class="box-tracejado">Nenhum relatório de anotação salvo ainda.</div>';
  } else {
    container.innerHTML = lista.map(function (rel) {
      const itensHtml = rel.itens.map(function (it, i) {
        return (
          '<div class="espaco-topo-pequeno">' +
            "<strong>" + (i + 1) + ". 📍 " + it.setor + " (" + it.hora + ")</strong>" +
            (it.texto ? '<p class="texto-apoio">' + it.texto + "</p>" : "") +
            (it.foto ? '<img src="' + it.foto + '" class="preview-img" alt="Foto">' : "") +
          "</div>"
        );
      }).join("");
      return (
        '<div class="bloco-branco sem-margem">' +
          "<strong>Relatório • " + rel.dataHora + "</strong>" +
          itensHtml +
        "</div>"
      );
    }).join("");
  }
  irParaTela("anot-relatorio");
}

/* Inicialização */
preencherSelectsSetores();
const jaViuIntro = localStorage.getItem(CHAVES.intro) === "sim";
irParaTela(jaViuIntro ? "menu" : "onboarding");
