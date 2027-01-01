const CHAVES = {
  intro: "controle_intro_vista_v1",
  validades: "controle_validades_v1",
  tarefas: "controle_tarefas_ck_v1",
  anotacoes: "controle_anotacoes_v1"
};

const SETORES = [
  "Açougue",
  "Cozinha",
  "Depósito",
  "Financeiro",
  "Frente de Caixa",
  "Frios",
  "Hortifruti",
  "Manutençao",
  "Padaria",
  "RH",
  "Salão de Vendas",
  "Trocas/Almoxarifado"
];

const FUNCOES = [
  "Encarregado",
  "Subencarregado",
  "Gerente",
  "Nutricionista",
  "Colaborador",
  "Gestor"
  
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

const ATALHOS_POR_SETOR = {
  "Açougue": {
    DIARIO: [
      "Balcão de bandejas",
      "Balcão de atendimento",
      "Sala manipulação bandejas",
      "Sala de dessosa",
      "Sala manipulação artesanal",
      "Recebimento de mercadorias",
      "Área atendimento balcão",
      "Preços/Cartazes",
      "Camera fria",
      "Deposito",
      "vestiário"
    ],
    FIM_DE_SEMANA: []
  }
};

function obterAtalhosDoSetorAtual() {
  const nome = estado.setorAtual || "";
  const cfg = ATALHOS_POR_SETOR[nome];
  if (!cfg) return ATALHOS;
  const base = [].concat(cfg.DIARIO || []);
  if (estado.tipoChecklistSetor === "FIM_DE_SEMANA" && Array.isArray(cfg.FIM_DE_SEMANA)) {
    return base.concat(cfg.FIM_DE_SEMANA);
  }
  return base;
}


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
let streamLeitorBarras = null;
let timerLeitorBarras = null;
let html5QrInstancia = null;
let ultimoCodigoLido = "";
let ultimoInstanteLeitura = 0;
let idValidadeEmEdicao = null;
let aguardandoCadastroBipe = false;

const CATALOGO_TEXTO = `
10001|Banana Prata kg|Hortifruti
10002|Maçã Gala kg|Hortifruti
7891000100103|Leite Integral 1L|Frios
`;

const CATALOGO_INICIAL = {};
CATALOGO_TEXTO.trim().split(/\r?\n/).forEach(function (linha) {
  const partes = linha.split("|");
  if (partes.length < 2) return;
  const codigo = partes[0].trim();
  const descricao = partes[1].trim();
  const setor = (partes[2] || "Hortifruti").trim();
  if (codigo && descricao) {
    CATALOGO_INICIAL[codigo] = { descricao: descricao, setor: setor };
  }
});

function lerCatalogo() {
  let salvo = {};
  try {
    salvo = JSON.parse(localStorage.getItem(CHAVES.catalogo) || "{}");
  } catch (_) {
    salvo = {};
  }
  const modo = localStorage.getItem("controle_modo_catalogo_v1");
  if (modo === "importar") {
    return Object.assign({}, CATALOGO_INICIAL, salvo);
  }
  return salvo;
}

function salvarNoCatalogo(codigo, descricao, departamento) {
  let salvo = {};
  try {
    salvo = JSON.parse(localStorage.getItem(CHAVES.catalogo) || "{}");
  } catch (_) {
    salvo = {};
  }
  salvo[codigo] = { descricao: descricao, setor: departamento };
  localStorage.setItem(CHAVES.catalogo, JSON.stringify(salvo));
}
const CHAVE_MODO_CATALOGO = "controle_modo_catalogo_v1";

function aplicarModoCatalogo(modo) {
  const boxEscolha = document.getElementById("boxEscolhaCatalogo");
  const boxConfirmar = document.getElementById("boxConfirmarImportacao");
  const btnTrocar = document.getElementById("btnTrocarModoCatalogo");

  if (boxConfirmar) boxConfirmar.hidden = true;

  if (modo) {
    if (boxEscolha) boxEscolha.hidden = true;
    if (btnTrocar) btnTrocar.hidden = false;
    return;
  }

  if (boxEscolha) boxEscolha.hidden = false;
  if (btnTrocar) btnTrocar.hidden = true;
}

function escolherModoCatalogo(modo) {
  const boxEscolha = document.getElementById("boxEscolhaCatalogo");
  const boxConfirmar = document.getElementById("boxConfirmarImportacao");

  if (modo === "importar") {
    if (boxEscolha) boxEscolha.hidden = true;
    if (boxConfirmar) boxConfirmar.hidden = false;
    return;
  }

  if (boxConfirmar) boxConfirmar.hidden = true;
  localStorage.setItem(CHAVE_MODO_CATALOGO, modo);
  aplicarModoCatalogo(modo);

  if (modo === "zero") {
    const campoCodigo = document.getElementById("valCodigo");
    if (campoCodigo) campoCodigo.focus();
  }
}

async function responderImportacaoCatalogo(resposta) {
  const boxConfirmar = document.getElementById("boxConfirmarImportacao");
  if (boxConfirmar) boxConfirmar.hidden = true;

  if (resposta === "sim") {
    let salvo = {};
    try {
      salvo = JSON.parse(localStorage.getItem(CHAVES.catalogo) || "{}");
    } catch (_) {
      salvo = {};
    }

    const mesclado = Object.assign({}, CATALOGO_INICIAL, salvo);
    let importadosCsv = 0;

    try {
      const resp = await fetch("catalogo.csv?v=" + Date.now());
      if (resp.ok) {
        const texto = (await resp.text()).replace(/^\uFEFF/, "");
        const linhas = texto.split(/\r?\n/).filter(function (l) {
          return l.trim() !== "";
        });

        linhas.forEach(function (linha, idx) {
          let sep = ",";
          if (linha.includes("|")) sep = "|";
          else if (linha.includes(";")) sep = ";";
          else if (linha.includes("\t")) sep = "\t";

          const partes = linha.split(sep).map(function (p) {
            return p.trim().replace(/^"|"$/g, "");
          });
                    const ean = partes[0];
          const temQuatroColunas = partes.length >= 4;
          const codInterno = temQuatroColunas ? partes[1] : "";

          const descricao = temQuatroColunas ? partes[2] : partes[1];
          const setor = (temQuatroColunas ? partes[3] : partes[2]) || "Hortifruti";

          if ((!ean && !codInterno) || !descricao) return;
          if (idx === 0 && /^(c[oó]digo|cod|ean|barras)/i.test(ean)) return;

          if (ean) {
            mesclado[ean] = { descricao: descricao, setor: setor };
          }
          if (codInterno) {
            mesclado[codInterno] = { descricao: descricao, setor: setor };
          }
          importadosCsv++;

        });
      }
    } catch (_) {}

    localStorage.setItem(CHAVES.catalogo, JSON.stringify(mesclado));
    localStorage.setItem(CHAVE_MODO_CATALOGO, "importar");
    aplicarModoCatalogo("importar");

    const total = importadosCsv > 0 ? importadosCsv : Object.keys(mesclado).length;
    alert(total + " produto(s) importado(s) do catálogo para o aplicativo.");
    return;
  }

  if (resposta === "nao") {
    localStorage.setItem(CHAVE_MODO_CATALOGO, "nao");
    aplicarModoCatalogo("nao");
    return;
  }

  localStorage.setItem(CHAVE_MODO_CATALOGO, "depois");
  aplicarModoCatalogo("depois");
}

function reabrirEscolhaModoCatalogo() {
  localStorage.removeItem(CHAVE_MODO_CATALOGO);
  aplicarModoCatalogo("");
}

aplicarModoCatalogo(localStorage.getItem(CHAVE_MODO_CATALOGO) || "");

function importarCatalogoArquivo(event) {
  const arquivo = event.target.files && event.target.files[0];
  if (!arquivo) return;

  const leitor = new FileReader();
  leitor.onload = function (e) {
    const texto = String(e.target.result || "").replace(/^\uFEFF/, "");
    const linhas = texto.split(/\r?\n/).filter(function (l) {
      return l.trim() !== "";
    });
    if (!linhas.length) {
      alert("O arquivo está vazio.");
      return;
    }

    let salvo = {};
    try {
      salvo = JSON.parse(localStorage.getItem(CHAVES.catalogo) || "{}");
    } catch (_) {
      salvo = {};
    }

    let importados = 0;
    linhas.forEach(function (linha, idx) {
      let sep = ",";
      if (linha.includes("|")) sep = "|";
      else if (linha.includes(";")) sep = ";";
      else if (linha.includes("\t")) sep = "\t";

      const partes = linha.split(sep).map(function (p) {
        return p.trim().replace(/^"|"$/g, "");
      });

      const codigo = partes[0];
      const descricao = partes[1];
      const setor = partes[2] || "Hortifruti";

      if (!codigo || !descricao) return;
      if (idx === 0 && /^(c[oó]digo|cod|ean|barras)/i.test(codigo)) return;

      salvo[codigo] = { descricao: descricao, setor: setor };
      importados++;
    });

    localStorage.setItem(CHAVES.catalogo, JSON.stringify(salvo));
    alert(importados + " produto(s) importado(s) para o catálogo.");
  };

  leitor.readAsText(arquivo, "UTF-8");
  event.target.value = "";
}
function processarArquivoCatalogo(arquivo) {
  if (!arquivo) return;
  importarCatalogoArquivo({ target: { files: [arquivo], value: "" } });
}

function ativarArrastarCatalogo() {
  const zona = document.getElementById("zonaSoltarCatalogo");
  if (!zona) return;

  ["dragenter", "dragover"].forEach(function (evento) {
    window.addEventListener(evento, function (e) {
      e.preventDefault();
    });
    zona.addEventListener(evento, function (e) {
      e.preventDefault();
      e.stopPropagation();
      zona.classList.add("arrastando");
    });
  });

  ["dragleave", "drop"].forEach(function (evento) {
    zona.addEventListener(evento, function (e) {
      e.preventDefault();
      e.stopPropagation();
      zona.classList.remove("arrastando");
    });
  });

  zona.addEventListener("drop", function (e) {
    const arquivo = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    processarArquivoCatalogo(arquivo);
  });

  window.addEventListener("drop", function (e) {
    e.preventDefault();
  });
}

ativarArrastarCatalogo();

function dataLocalIso(diasSomados) {
  const dt = new Date();
  dt.setDate(dt.getDate() + (diasSomados || 0));
  const ano = dt.getFullYear();
  const mes = String(dt.getMonth() + 1).padStart(2, "0");
  const dia = String(dt.getDate()).padStart(2, "0");
  return ano + "-" + mes + "-" + dia;
}

function aplicarPeriodoPadraoValidade() {
  const campoInicio = document.getElementById("valDataInicio");
  const campoFim = document.getElementById("valDataFim");
  if (campoInicio) campoInicio.value = dataLocalIso(0);
  if (campoFim) campoFim.value = dataLocalIso(7);
}

function preencherSelectsSetores() {
  const valSetor = document.getElementById("valSetor");
  if (valSetor) {
    valSetor.innerHTML = SETORES.map(function (s) {
      return '<option value="' + s + '">' + s + "</option>";
    }).join("");
  }

  const listaChecks = document.getElementById("listaCheckSetoresVal");
  if (listaChecks) {
    listaChecks.innerHTML = SETORES.map(function (s) {
      return (
        '<label class="item-check-setor">' +
          '<input type="checkbox" class="chk-filtro-setor-val" value="' + s + '">' +
          "<span>" + s + "</span>" +
        "</label>"
      );
    }).join("");
  }
}

function obterSetoresMarcadosValidade() {
  const marcados = [];
  document.querySelectorAll(".chk-filtro-setor-val:checked").forEach(function (el) {
    marcados.push(el.value);
  });
  return marcados;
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

let audioCtxBipe = null;

function desbloquearAudioBipe() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtxBipe) {
    audioCtxBipe = new AudioCtx();
  }
  if (audioCtxBipe.state === "suspended") {
    audioCtxBipe.resume().catch(function () {});
  }
  return audioCtxBipe;
}

document.addEventListener("pointerdown", desbloquearAudioBipe, { passive: true });

function emitirTomBipe(ctx, frequencia, inicio, duracao, volume) {
  const osc = ctx.createOscillator();
  const filtro = ctx.createBiquadFilter();
  const ganho = ctx.createGain();

  osc.type = "square";
  osc.frequency.setValueAtTime(frequencia, inicio);

  filtro.type = "lowpass";
  filtro.frequency.setValueAtTime(4200, inicio);

  ganho.gain.setValueAtTime(0.0001, inicio);
  ganho.gain.linearRampToValueAtTime(volume, inicio + 0.008);
  ganho.gain.setValueAtTime(volume, inicio + duracao - 0.015);
  ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);

  osc.connect(filtro);
  filtro.connect(ganho);
  ganho.connect(ctx.destination);

  osc.start(inicio);
  osc.stop(inicio + duracao + 0.01);
}

function tocarBipeLeitura() {
  try {
    const ctx = desbloquearAudioBipe();
    if (!ctx) return;

    const tocar = function () {
      const agora = ctx.currentTime;
      emitirTomBipe(ctx, 2200, agora, 0.095, 0.35);
    };

    if (ctx.state === "suspended") {
      ctx.resume().then(tocar).catch(function () {});
    } else {
      tocar();
    }
  } catch (_) {}

  if (navigator.vibrate) {
    navigator.vibrate(90);
  }
}

function tocarBipeConfirmacao() {
  try {
    const ctx = desbloquearAudioBipe();
    if (!ctx) return;

    const tocar = function () {
      const agora = ctx.currentTime;
      emitirTomBipe(ctx, 1600, agora, 0.075, 0.32);
      emitirTomBipe(ctx, 2400, agora + 0.095, 0.11, 0.36);
    };

    if (ctx.state === "suspended") {
      ctx.resume().then(tocar).catch(function () {});
    } else {
      tocar();
    }
  } catch (_) {}

  if (navigator.vibrate) {
    navigator.vibrate([70, 40, 100]);
  }
}

function dataLocalBr(diasSomados) {
  return formatarDataBr(dataLocalIso(diasSomados || 0));
}

function normalizarDataValidadeIso(valor) {
  const txt = String(valor || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) {
    return txt;
  }

  const digitos = txt.replace(/\D/g, "");
  let diaTxt = "";
  let mesTxt = "";
  let anoTxt = "";

  if (digitos.length === 6) {
    diaTxt = digitos.slice(0, 2);
    mesTxt = digitos.slice(2, 4);
    anoTxt = "20" + digitos.slice(4, 6);
  } else if (digitos.length === 8) {
    diaTxt = digitos.slice(0, 2);
    mesTxt = digitos.slice(2, 4);
    anoTxt = digitos.slice(4, 8);
  } else {
    return "";
  }

  const dia = Number(diaTxt);
  const mes = Number(mesTxt);
  const ano = Number(anoTxt);
  const teste = new Date(ano, mes - 1, dia);
  if (
    teste.getFullYear() !== ano ||
    teste.getMonth() !== mes - 1 ||
    teste.getDate() !== dia
  ) {
    return "";
  }
  return anoTxt + "-" + mesTxt + "-" + diaTxt;
}

function selecionarOuCriarSetor(nomeSetor) {
  const campoSetor = document.getElementById("valSetor");
  if (!campoSetor) return;
  const limpo = String(nomeSetor || "").trim();
  if (!limpo) return;

  let opcao = Array.from(campoSetor.options).find(function (opt) {
    return opt.value.trim().toLowerCase() === limpo.toLowerCase();
  });

  if (!opcao) {
    opcao = document.createElement("option");
    opcao.value = limpo;
    opcao.textContent = limpo;
    campoSetor.appendChild(opcao);
  }

  campoSetor.value = opcao.value;
}
function mostrarCampoSetor(visivel) {
  const campoSetor = document.getElementById("valSetor");
  if (!campoSetor) return;
  campoSetor.hidden = !visivel;
  campoSetor.style.display = visivel ? "" : "none";
  const rotulo = document.querySelector('label[for="valSetor"]');
  if (rotulo) {
    rotulo.hidden = !visivel;
    rotulo.style.display = visivel ? "" : "none";
  }
}

function mascaraDataValidade(event) {
  const campo = event.target;
  const digitos = campo.value.replace(/\D/g, "").slice(0, 6);
  let formatado = digitos;
  if (digitos.length > 4) {
    formatado = digitos.slice(0, 2) + "/" + digitos.slice(2, 4) + "/" + digitos.slice(4);
  } else if (digitos.length > 2) {
    formatado = digitos.slice(0, 2) + "/" + digitos.slice(2);
  }
  campo.value = formatado;
}

let candidatoCodigoLido = "";
let contagemCandidatoCodigo = 0;
let instanteCandidatoCodigo = 0;

function digitoVerificadorEanValido(codigo) {
  if (!/^\d+$/.test(codigo)) return true;
  if (codigo.length !== 8 && codigo.length !== 12 && codigo.length !== 13 && codigo.length !== 14) {
    return true;
  }
  const corpo = codigo.slice(0, -1).split("").reverse();
  let soma = 0;
  for (let i = 0; i < corpo.length; i++) {
    soma += Number(corpo[i]) * (i % 2 === 0 ? 3 : 1);
  }
  const esperado = (10 - (soma % 10)) % 10;
  return esperado === Number(codigo[codigo.length - 1]);
}

function aoLerCodigoBarras(codigoLido) {
  const limpo = String(codigoLido || "").trim();
  if (!limpo || aguardandoCadastroBipe) return;

  if (!digitoVerificadorEanValido(limpo)) {
    return;
  }

  const agora = Date.now();
  if (limpo === candidatoCodigoLido && agora - instanteCandidatoCodigo < 900) {
    contagemCandidatoCodigo++;
  } else {
    candidatoCodigoLido = limpo;
    contagemCandidatoCodigo = 1;
    instanteCandidatoCodigo = agora;
    return;
  }

  if (contagemCandidatoCodigo < 2) {
    return;
  }

  candidatoCodigoLido = "";
  contagemCandidatoCodigo = 0;

  if (limpo === ultimoCodigoLido && agora - ultimoInstanteLeitura < 1500) {
    return;
  }
  ultimoCodigoLido = limpo;
  ultimoInstanteLeitura = agora;


  tocarBipeLeitura();

  const cadastrado = lerCatalogo()[limpo];
  const extras = document.getElementById("valCamposExtras");
  const campoCodigo = document.getElementById("valCodigo");
  const campoDesc = document.getElementById("valDescricao");
  const campoData = document.getElementById("valData");
  const btn = document.getElementById("btnValContinuar");

  aguardandoCadastroBipe = true;
  idValidadeEmEdicao = null;

  if (campoCodigo) campoCodigo.value = limpo;
  if (campoData) campoData.value = "";
  if (extras) extras.hidden = false;
  document.getElementById("btnValExcluir").hidden = true;

  const btnVoltar = document.getElementById("btnValVoltarColeta");
  if (btnVoltar) btnVoltar.hidden = false;

  fecharLeitorCodigoBarras();

  if (cadastrado) {
    if (campoDesc) campoDesc.value = cadastrado.descricao;
    selecionarOuCriarSetor(cadastrado.setor);
    mostrarCampoSetor(false);
    if (btn) btn.textContent = "Salvar Validade e Próximo";
    setTimeout(function () {
      if (campoData) {
        campoData.scrollIntoView({ behavior: "smooth", block: "center" });
        campoData.focus();
      }
    }, 120);
    return;
  }
  mostrarCampoSetor(true);
  if (campoDesc) campoDesc.value = "";
  if (btn) btn.textContent = "Cadastrar Produto e Salvar";
  setTimeout(function () {
    if (campoDesc) {
      campoDesc.scrollIntoView({ behavior: "smooth", block: "center" });
      campoDesc.focus();
    }
  }, 120);
}

async function abrirLeitorCodigoBarras() {
  await fecharLeitorCodigoBarras();

  const box = document.getElementById("boxLeitorBarras");
  const video = document.getElementById("videoLeitorBarras");
  const status = document.getElementById("statusLeitorBarras");
  box.hidden = false;
  status.textContent = "Aponte a câmera para o código de barras.";

  if ("BarcodeDetector" in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      const detector = new BarcodeDetector({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"]
      });
      streamLeitorBarras = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false
      });
      video.hidden = false;
      video.srcObject = streamLeitorBarras;
      await video.play();

      timerLeitorBarras = setInterval(async function () {
        if (!streamLeitorBarras || video.readyState < 2) return;
        try {
          const codigos = await detector.detect(video);
          if (codigos && codigos.length && codigos[0].rawValue) {
            aoLerCodigoBarras(codigos[0].rawValue);
          }
        } catch (_) {}
      }, 180);
      return;
    } catch (_) {
      await fecharLeitorCodigoBarras();
      box.hidden = false;
    }
  }

  if (typeof Html5Qrcode !== "undefined") {
    try {
      video.hidden = true;
      html5QrInstancia = new Html5Qrcode("leitorBarrasArea");
      await html5QrInstancia.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 110 } },
        function (textoDecodificado) {
          aoLerCodigoBarras(textoDecodificado);
        },
        function () {}
      );
      return;
    } catch (_) {}
  }

  status.textContent = "Não foi possível abrir a câmera. Verifique a permissão ou digite o código.";
}

async function fecharLeitorCodigoBarras() {
  if (timerLeitorBarras) {
    clearInterval(timerLeitorBarras);
    timerLeitorBarras = null;
  }
  if (streamLeitorBarras) {
    streamLeitorBarras.getTracks().forEach(function (t) { t.stop(); });
    streamLeitorBarras = null;
  }
  if (html5QrInstancia) {
    try {
      await html5QrInstancia.stop();
      html5QrInstancia.clear();
    } catch (_) {}
    html5QrInstancia = null;
  }
  const video = document.getElementById("videoLeitorBarras");
  if (video) {
    video.srcObject = null;
    video.hidden = false;
  }
  const box = document.getElementById("boxLeitorBarras");
  if (box) {
    box.hidden = true;
  }
}

function dataHojeMaisDiasIso(diasSomados) {
  const agora = new Date();
  const alvo = new Date(
    agora.getFullYear(),
    agora.getMonth(),
    agora.getDate() + (Number(diasSomados) || 0)
  );
  const ano = String(alvo.getFullYear());
  const mes = String(alvo.getMonth() + 1).padStart(2, "0");
  const dia = String(alvo.getDate()).padStart(2, "0");
  return ano + "-" + mes + "-" + dia;
}

function aplicarPeriodoFiltroRelatorio(diasFinais, executarFiltro) {
  const inicio = document.getElementById("valDataInicio");
  const fim = document.getElementById("valDataFim");
  if (!inicio || !fim) return;
  inicio.value = dataHojeMaisDiasIso(0);
  fim.value = dataHojeMaisDiasIso(diasFinais);
  if (executarFiltro && typeof filtrarValidades === "function") {
    filtrarValidades();
  }
}

function somarDiasValidade(dias) {
  aplicarPeriodoFiltroRelatorio(Number(dias) || 0, true);
}

(function inicializarPeriodoPadrao7Dias() {
  const aplicar = function () {
    const inicio = document.getElementById("valDataInicio");
    const fim = document.getElementById("valDataFim");
    if (inicio && fim && !inicio.value && !fim.value) {
      aplicarPeriodoFiltroRelatorio(7, true);
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", aplicar);
  } else {
    aplicar();
  }
})();

function limparFormularioValidade() {
  idValidadeEmEdicao = null;
  aguardandoCadastroBipe = false;
  document.getElementById("valCodigo").value = "";
  document.getElementById("valDescricao").value = "";
  document.getElementById("valData").value = "";
  document.getElementById("valCamposExtras").hidden = true;
  document.getElementById("btnValContinuar").textContent = "Continuar";
  document.getElementById("btnValExcluir").hidden = true;
}
function voltarColetaInicial() {
  aguardandoCadastroBipe = false;
  idValidadeEmEdicao = null;
  fecharLeitorCodigoBarras();
  limparFormularioValidade();

  const btnVoltar = document.getElementById("btnValVoltarColeta");
  if (btnVoltar) btnVoltar.hidden = true;

  const campoCodigo = document.getElementById("valCodigo");
  if (campoCodigo) {
    campoCodigo.scrollIntoView({ behavior: "smooth", block: "center" });
    campoCodigo.focus();
  }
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
    const cadastrado = lerCatalogo()[codigo];
    if (cadastrado) {
      document.getElementById("valDescricao").value = cadastrado.descricao;
      selecionarOuCriarSetor(cadastrado.setor);
    }
    mostrarCampoSetor(!cadastrado);
    document.getElementById("valData").value = "";
    extras.hidden = false;
    btn.textContent = cadastrado ? "Salvar Validade e Próximo" : "Cadastrar Produto e Salvar";
    const btnVoltar = document.getElementById("btnValVoltarColeta");
    if (btnVoltar) btnVoltar.hidden = false;
    return;
  }

  const descricao = document.getElementById("valDescricao").value.trim();
  const departamento = document.getElementById("valSetor").value.trim();
  const data = normalizarDataValidadeIso(document.getElementById("valData").value);
  if (!descricao || !departamento || !data) {
    alert("Preencha a descrição do produto, o setor e uma data válida (DD/MM/AAAA).");
    return;
  }

  try {
    const catalogoAtual = lerCatalogo();
    if (!catalogoAtual[codigo] || idValidadeEmEdicao !== null) {
      salvarNoCatalogo(codigo, descricao, departamento);
    }
  } catch (_) {}

  const lista = lerLista(CHAVES.validades);
  const veioDoBipe = aguardandoCadastroBipe;

  if (idValidadeEmEdicao !== null) {
    const indice = lista.findIndex(function (item, i) {
      return (item.id || String(i)) === idValidadeEmEdicao;
    });
    if (indice !== -1) {
      lista[indice].codigo = codigo;
      lista[indice].descricao = descricao;
      lista[indice].setor = departamento;
      lista[indice].data = data;
    }
    salvarLista(CHAVES.validades, lista);
    voltarColetaInicial();
    filtrarValidades();
    return;
  }

  const jaExisteMesmaData = lista.some(function (item) {
    return item.codigo === codigo && item.data === data;
  });

  if (jaExisteMesmaData) {
    alert("Data e produto já cadastrado (" + descricao + " • " + formatarDataBr(data) + ").");
    voltarColetaInicial();
    if (veioDoBipe) abrirLeitorCodigoBarras();
    return;
  }

  lista.unshift({
    id: "VAL-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
    codigo: codigo,
    descricao: descricao,
    setor: departamento,
    data: data
  });

  try {
    salvarLista(CHAVES.validades, lista);
  } catch (erro) {
    alert("Sem espaço no navegador para salvar a coleta (" + erro.message + ").");
    return;
  }

      tocarBipeLeitura();

  fecharLeitorCodigoBarras();
  voltarColetaInicial();
  filtrarValidades();

}

function editarValidade(chaveItem) {
  const lista = lerLista(CHAVES.validades);
  const item = lista.find(function (it, i) {
    return (it.id || String(i)) === chaveItem;
  });
  if (!item) return;

  fecharLeitorCodigoBarras();
  idValidadeEmEdicao = chaveItem;
  aguardandoCadastroBipe = false;

  document.getElementById("valCodigo").value = item.codigo || "";
  document.getElementById("valDescricao").value = item.descricao || "";
  selecionarOuCriarSetor(item.setor);
  mostrarCampoSetor(true);
  document.getElementById("valData").value = formatarDataBr(item.data);

  document.getElementById("valCamposExtras").hidden = false;
  document.getElementById("btnValContinuar").textContent = "Salvar Alterações";
  document.getElementById("btnValExcluir").hidden = false;

  const btnVoltar = document.getElementById("btnValVoltarColeta");
  if (btnVoltar) btnVoltar.hidden = false;

  const campoDesc = document.getElementById("valDescricao");
  if (campoDesc) {
    campoDesc.scrollIntoView({ behavior: "smooth", block: "center" });
    campoDesc.focus();
  }
}

function excluirValidadeEmEdicao() {
  if (idValidadeEmEdicao === null) return;
  if (!confirm("Deseja excluir este item coletado?")) return;

  const lista = lerLista(CHAVES.validades).filter(function (it, i) {
    return (it.id || String(i)) !== idValidadeEmEdicao;
  });
  salvarLista(CHAVES.validades, lista);
  voltarColetaInicial();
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

function obterValidadesFiltradas() {
  const campoInicio = document.getElementById("valDataInicio");
  const campoFim = document.getElementById("valDataFim");
  if (!campoInicio.value || !campoFim.value) {
    aplicarPeriodoPadraoValidade();
  }
  const inicio = campoInicio.value;
  const fim = campoFim.value;
  const setoresMarcados = obterSetoresMarcadosValidade();

  return lerLista(CHAVES.validades)
    .map(function (item, idx) {
      return { item: item, chave: item.id || String(idx) };
    })
    .filter(function (entry) {
      const item = entry.item;
      if (inicio && item.data < inicio) return false;
      if (fim && item.data > fim) return false;
      if (setoresMarcados.length && !setoresMarcados.includes(item.setor)) return false;
      return true;
    })
    .sort(function (a, b) {
      const setorA = a.item.setor || "Geral";
      const setorB = b.item.setor || "Geral";
      if (setorA !== setorB) {
        return setorA.localeCompare(setorB, "pt-BR");
      }
      return (a.item.data || "").localeCompare(b.item.data || "");
    });
}

function filtrarValidades() {
  const corpo = document.getElementById("valTabelaCorpo");
  const itens = obterValidadesFiltradas();

  if (!itens.length) {
    corpo.innerHTML = '<tr><td colspan="3">Nenhum produto encontrado para este filtro.</td></tr>';
    return;
  }

  const htmlLinhas = [];
  let setorAtual = "";
  itens.forEach(function (entry) {
    const it = entry.item;
    const nomeSetor = it.setor || "Geral";
    if (nomeSetor !== setorAtual) {
      setorAtual = nomeSetor;
      htmlLinhas.push(
        '<tr class="linha-grupo-setor"><td colspan="3">Setor: ' + nomeSetor + "</td></tr>"
      );
    }
    htmlLinhas.push(
      "<tr>" +
        "<td>" + formatarDataBr(it.data) + "</td>" +
        '<td><button type="button" class="btn-editar-item" title="Editar ou excluir" onclick="editarValidade(\'' + entry.chave + '\')">✏️</button>' + it.descricao + "</td>" +
        "<td>" + it.codigo + "</td>" +
      "</tr>"
    );
  });

  corpo.innerHTML = htmlLinhas.join("");
}

function limparFiltroValidades() {
  aplicarPeriodoPadraoValidade();
  document.querySelectorAll(".chk-filtro-setor-val").forEach(function (el) {
    el.checked = false;
  });
  filtrarValidades();
}

function montarTextoRelatorioValidade(entries) {
  const inicio = formatarDataBr(document.getElementById("valDataInicio").value);
  const fim = formatarDataBr(document.getElementById("valDataFim").value);
  const linhas = ["Relatório de Validades (" + inicio + " a " + fim + ")"];
  let setorAnterior = "";

  entries.forEach(function (entry) {
    const it = entry.item;
    const nomeSetor = it.setor || "Geral";
    if (nomeSetor !== setorAnterior) {
      linhas.push("\nSetor: " + nomeSetor);
      setorAnterior = nomeSetor;
    }
    linhas.push("• " + formatarDataBr(it.data) + " | " + it.descricao + " (" + it.codigo + ")");
  });

  return linhas.join("\n");
}

function abrirVisualizacaoImpressaoValidade() {
  const entries = obterValidadesFiltradas();
  const inicio = formatarDataBr(document.getElementById("valDataInicio").value);
  const fim = formatarDataBr(document.getElementById("valDataFim").value);
  const setores = obterSetoresMarcadosValidade();

  document.getElementById("resumoPeriodoImpressaoVal").textContent =
    "Período: " + inicio + " a " + fim +
    (setores.length ? " • Setores: " + setores.join(", ") : " • Todos os setores");

  const corpo = document.getElementById("tabelaImpressaoValCorpo");
  if (!entries.length) {
    corpo.innerHTML = '<tr><td colspan="3">Nenhum produto encontrado para este filtro.</td></tr>';
  } else {
    const htmlLinhas = [];
    let setorAtual = "";
    entries.forEach(function (entry) {
      const it = entry.item;
      const nomeSetor = it.setor || "Geral";
      if (nomeSetor !== setorAtual) {
        setorAtual = nomeSetor;
        htmlLinhas.push(
          '<tr class="linha-grupo-setor"><td colspan="3">Setor: ' + nomeSetor + "</td></tr>"
        );
      }
      htmlLinhas.push(
        "<tr>" +
          "<td>" + formatarDataBr(it.data) + "</td>" +
          "<td>" + it.descricao + "</td>" +
          "<td>" + it.codigo + "</td>" +
        "</tr>"
      );
    });
    corpo.innerHTML = htmlLinhas.join("");
  }

  irParaTela("val-impressao");
}

function imprimirRelatorioValidade() {
  abrirVisualizacaoImpressaoValidade();
  setTimeout(function () {
    window.print();
  }, 120);
}

function salvarPdfRelatorioValidade() {
  abrirVisualizacaoImpressaoValidade();
  setTimeout(function () {
    window.print();
  }, 120);
}

function exportarValidadeCsv() {
  const entries = obterValidadesFiltradas();
  if (!entries.length) {
    alert("Nenhum produto encontrado para exportar.");
    return;
  }
  const linhas = ["Setor;Validade;Produto;Codigo"].concat(
    entries.map(function (entry) {
      const i = entry.item;
      return [i.setor || "Geral", formatarDataBr(i.data), i.descricao, i.codigo].join(";");
    })
  );
  const blob = new Blob(["\uFEFF" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "relatorio_validades.csv";
  a.click();
}

function compartilharValidades() {
  const entries = obterValidadesFiltradas();
  if (!entries.length) {
    alert("Nenhum produto encontrado para compartilhar.");
    return;
  }
  const texto = montarTextoRelatorioValidade(entries);
  if (navigator.share) {
    navigator.share({ title: "Relatório de Validades", text: texto }).catch(function () {});
  } else {
    alert(texto);
  }
}

function enviarNotificacaoCelularValidade() {
  const entries = obterValidadesFiltradas();
  if (!entries.length) {
    alert("Nenhum produto encontrado para enviar.");
    return;
  }
  const bruto = document.getElementById("valTelefoneNotif").value.replace(/\D/g, "");
  if (bruto.length < 10) {
    alert("Digite um número de celular válido com DDD.");
    return;
  }
  const numero = bruto.startsWith("55") ? bruto : "55" + bruto;
  const texto = montarTextoRelatorioValidade(entries);
  const url = "https://wa.me" + numero + "?text=" + encodeURIComponent(texto);
  window.open(url, "_blank");
}

/* Checklist: subtelas de entrada */
function abrirOpcoesArea(area) {
  estado.areaAtual = area;
    const mapa = {
    VISTORIA: { dir: "Vistoria", botao: "+ Fazer Vistoria" },
    INSPECAO: { dir: "Checklist setores", botao: "+ Checklist Segunda a Sexta" },
    ANOTACOES: { dir: "Anotações", botao: "+ Fazer Anotação" }
  };
  const info = mapa[area] || mapa.VISTORIA;
  document.getElementById("ckOpcoesTituloDir").textContent = info.dir;
  document.getElementById("btnCkAcaoPrincipal").textContent = info.botao;
  const btnFds = document.getElementById("btnCkFimDeSemana");
  if (btnFds) {
    btnFds.hidden = area !== "INSPECAO";
  }
  irParaTela("ck-opcoes");
}

function avancarDeOpcoes(tipoChecklist) {
  if (estado.areaAtual === "ANOTACOES") {
    estado.rascunhoAnotacoes = [];
    removerFotoAnotacao();
    renderizarGradeSetoresAnotacao();
    irParaTela("anot-setor");
    return;
  }
  if (estado.areaAtual === "INSPECAO") {
    estado.tipoChecklistSetor = tipoChecklist || "DIARIO";
  }
  const rotulo = estado.areaAtual === "INSPECAO" ? "Checklist setores" : "Vistoria";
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

  const titulo = estado.areaAtual === "INSPECAO" ? "Checklist" : "Vistoria";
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
  estado.areaAtual === "INSPECAO" ? "Checklist do Setor" : "Vistoria do Setor";
  renderizarAtalhosRapidos();
  atualizarListaTarefasSetor();
  irParaTela("ck-tarefa");
}

function renderizarAtalhosRapidos() {
  const grid = document.getElementById("gridAtalhosRapidos");
    grid.innerHTML = obterAtalhosDoSetorAtual().map(function (atalho) {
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
(function () {
  const CHAVE_STORAGE_SUBLISTA = "ck_sublista_atalho_v2";
  const CHAVE_STORAGE_FINALIZADOS = "ck_checklists_finalizados_v1";
  const CHAVE_MODO_RETORNO = "ck_modo_retorno_ativo_v1";
  const ID_ESTILO_SUBLISTA = "ck-sublista-estilo-unico";

  function injetarEstiloSublista() {
    const antigo = document.getElementById(ID_ESTILO_SUBLISTA);
    if (antigo) antigo.remove();
    const style = document.createElement("style");
    style.id = ID_ESTILO_SUBLISTA;
    style.textContent = `
      section[data-tela="ck-tarefa"] .ck-oculto-temporario {
        display: none !important;
      }

      section[data-tela="ck-tarefa"] button.ck-atalho-ativo {
        background: #0f2942;
        color: #ffffff;
        border-color: #0f2942;
      }

      #ckSublistaAtalho {
        margin-top: 14px;
        padding: 12px 10px;
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
      }

      .ck-sublista-titulo {
        font-size: 15px;
        font-weight: 700;
        color: #0f172a;
        text-align: center;
        margin-bottom: 10px;
      }

      .ck-sublista-item {
        border-top: 1px solid #cbd5e1;
        padding: 10px 0;
      }

      .ck-sublista-item:first-of-type {
        border-top: none;
      }

      .ck-sublista-topo {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 8px;
      }

      .ck-sublista-texto {
        flex: 1 1 135px;
        font-size: 12px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.3;
      }

      .ck-conceitos-area {
        display: flex;
        align-items: flex-end;
        gap: 8px;
        flex-wrap: wrap;
      }

      .ck-conceitos-grupo {
        display: grid;
        grid-template-columns: repeat(3, 44px);
        gap: 4px;
        text-align: center;
      }

      .ck-conceito-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }

      .ck-conceito-rotulo {
        font-size: 9.5px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1;
        white-space: nowrap;
      }

      .ck-quad {
        width: 28px;
        height: 26px;
        margin: 0 auto;
        padding: 0;
        border: 2.5px solid #0f172a;
        border-radius: 5px;
        background: #ffffff;
        color: #0f172a;
        font-size: 11px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }

      .ck-quad.ativo-r {
        background: #d97706;
        border-color: #d97706;
        color: #ffffff;
      }

      .ck-quad.ativo-b {
        background: #2563eb;
        border-color: #2563eb;
        color: #ffffff;
      }

      .ck-quad.ativo-o {
        background: #0f766e;
        border-color: #0f766e;
        color: #ffffff;
      }

      .ck-selo-verificado {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 26px;
        padding: 0 8px 0 4px;
        border-radius: 6px;
        background: #16a34a;
        color: #ffffff;
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 0.4px;
        white-space: nowrap;
      }

      .ck-selo-verificado[hidden] {
        display: none !important;
      }

      .ck-selo-icone {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #16a34a;
        border: 1.5px solid #ffffff;
        color: #ffffff;
        font-size: 11px;
        font-weight: 900;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .ck-obs-box,
      .ck-retorno-box {
        margin-top: 8px;
        padding: 6px 8px;
        background: #e2e8f0;
        border-left: 3px solid #0f2942;
        border-radius: 6px;
      }

      .ck-obs-label,
      .ck-retorno-label {
        display: block;
        font-size: 10px;
        font-weight: 700;
        color: #0f2942;
        margin-bottom: 4px;
      }

      .ck-obs-input,
      .ck-retorno-input {
        width: 100%;
        min-height: 44px;
        padding: 6px 8px;
        border: 1px solid #94a3b8;
        border-radius: 5px;
        background: #ffffff;
        color: #0f172a;
        font-size: 12px;
        font-family: inherit;
        resize: vertical;
        box-sizing: border-box;
      }

      .ck-retorno-input[readonly] {
        background: #f8fafc;
        color: #334155;
      }

      .ck-foto-barra {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 8px;
      }

      .ck-foto-btn {
        display: inline-flex;
        align-items: center;
        padding: 5px 9px;
        border: 1px solid #94a3b8;
        border-radius: 6px;
        background: #ffffff;
        color: #0f2942;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }

      .ck-foto-input {
        display: none;
      }

      .ck-foto-preview {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .ck-foto-preview img {
        width: 40px;
        height: 40px;
        object-fit: cover;
        border-radius: 6px;
        border: 1px solid #94a3b8;
      }

      .ck-foto-remover {
        border: none;
        border-radius: 5px;
        background: #dc2626;
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
        padding: 3px 6px;
        cursor: pointer;
      }

      .ck-data-hora,
      .ck-retorno-data {
        margin-top: 4px;
        font-size: 10px;
        font-weight: 600;
        color: #475569;
      }

      .ck-acoes-rodape {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-top: 14px;
        padding-top: 10px;
        border-top: 1px solid #cbd5e1;
      }

      .ck-btn-continuar,
      .ck-btn-finalizar,
      .ck-btn-pdf {
        border: none;
        border-radius: 8px;
        padding: 10px 8px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .ck-btn-continuar {
        background: #d97706;
        color: #ffffff;
      }

      .ck-btn-finalizar {
        background: #16a34a;
        color: #ffffff;
      }

      .ck-btn-pdf {
        background: #0f2942;
        color: #ffffff;
        width: 100%;
        margin-top: 8px;
      }
    `;
    document.head.appendChild(style);
  }

  function normalizarChaveAtalho(texto) {
    return String(texto || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\bde\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizarConceitoItem(item) {
    if (item.conceito === "E") {
      item.conceito = "O";
    }
    return item.conceito || "";
  }

  function descreverConceito(valor) {
    if (valor === "R") return "Regular";
    if (valor === "B") return "Bom";
    if (valor === "O" || valor === "E") return "Ótimo";
    return "";
  }

  function usuarioPodeEditarRetornoSupervisor() {
    if (typeof estado !== "undefined" && estado) {
      const perfil = normalizarChaveAtalho(
        estado.perfil ||
          estado.cargo ||
          estado.papel ||
          estado.tipoUsuario ||
          (estado.usuario &&
            (estado.usuario.perfil ||
              estado.usuario.cargo ||
              estado.usuario.papel)) ||
          ""
      );
      if (
        perfil.includes("admin") ||
        perfil.includes("superv") ||
        perfil.includes("superior") ||
        perfil.includes("gerent") ||
        perfil.includes("diret") ||
        estado.isAdmin === true ||
        estado.ehSuperior === true
      ) {
        return true;
      }
      if (perfil.includes("encarreg")) {
        return false;
      }
    }
    return true;
  }

  function estaEmModoRetornoChecklist() {
    try {
      if (sessionStorage.getItem(CHAVE_MODO_RETORNO) === "1") return true;
    } catch (e) {}
    const secaoVisivel = document.querySelector(
      "section[data-tela]:not([hidden])"
    );
    const nomeTela = normalizarChaveAtalho(
      (secaoVisivel && secaoVisivel.getAttribute("data-tela")) || ""
    );
    return nomeTela.includes("retorno");
  }

  function definirModoRetornoChecklist(ativo) {
    try {
      sessionStorage.setItem(CHAVE_MODO_RETORNO, ativo ? "1" : "0");
    } catch (e) {}
  }

  function ocultarAreaAntigaTarefa() {
    const secao = document.querySelector('section[data-tela="ck-tarefa"]');
    if (!secao) return;

    const titulos = secao.querySelectorAll(".ck-titulo-secao");
    let tituloAlvo = null;
    titulos.forEach(function (el) {
      if ((el.textContent || "").toLowerCase().includes("o que precisa fazer")) {
        tituloAlvo = el;
      }
    });

    if (tituloAlvo) {
      let atual = tituloAlvo;
      while (atual) {
        if (atual.id !== "ckSublistaAtalho") {
          atual.classList.add("ck-oculto-temporario");
        }
        atual = atual.nextElementSibling;
      }
    }
  }

  function formatarDataHoraAgora() {
    const agora = new Date();
    const data = agora.toLocaleDateString("pt-BR");
    const hora = agora.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    return data + " às " + hora;
  }

  function registrarDataHoraItem(item) {
    const conceito = normalizarConceitoItem(item);
    const temConteudo = Boolean(
      conceito || String(item.avaliacao || "").trim() || item.foto
    );
    item.atualizadoEm = temConteudo ? formatarDataHoraAgora() : "";
  }

  function registrarDataHoraRetorno(item) {
    const temRetorno = Boolean(String(item.retornoSuperior || "").trim());
    item.retornoSuperiorEm = temRetorno ? formatarDataHoraAgora() : "";
  }

  function carregarRespostasSublista() {
    if (typeof estado !== "undefined" && estado && estado.respostasSublista) {
      return estado.respostasSublista;
    }
    let dados = {};
    try {
      const salvo = localStorage.getItem(CHAVE_STORAGE_SUBLISTA);
      dados = salvo ? JSON.parse(salvo) : {};
    } catch (e) {
      dados = {};
    }
    if (typeof estado !== "undefined" && estado) {
      estado.respostasSublista = dados;
    }
    return dados;
  }

  function salvarRespostasSublista(dados) {
    const alvo =
      dados ||
      (typeof estado !== "undefined" && estado && estado.respostasSublista) ||
      {};
    try {
      localStorage.setItem(CHAVE_STORAGE_SUBLISTA, JSON.stringify(alvo));
    } catch (e) {}
  }

  function salvarChecklistFinalizado(registro) {
    let lista = [];
    try {
      const salvo = localStorage.getItem(CHAVE_STORAGE_FINALIZADOS);
      lista = salvo ? JSON.parse(salvo) : [];
    } catch (e) {
      lista = [];
    }
    lista.unshift(registro);
    try {
      localStorage.setItem(CHAVE_STORAGE_FINALIZADOS, JSON.stringify(lista));
    } catch (e) {}
  }

      function gerarPdfECompartilhar(nomeAtalho, setor, listaItens) {
    const janela = window.open("", "_blank");
    if (!janela) {
      window.print();
      return;
    }
    const linhasHtml = listaItens
      .map(function (it, i) {
        const nota = descreverConceito(normalizarConceitoItem(it));
        const fotoHtml = it.foto
          ? '<div style="margin-top:10px;"><img src="' +
            it.foto +
          '" style="width:920px;max-width:100%;height:360px;object-fit:cover;border-radius:8px;border:1px solid #94a3b8;"></div>'
          : "";
        return (
          '<div style="border-bottom:1.5px solid #cbd5e1;padding:16px 0;page-break-inside:avoid;">' +
          '<div style="font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">' +
          (i + 1) +
          " - " +
          it.texto +
          (nota ? " [" + nota + " - VERIFICADO]" : "") +
          "</div>" +
          (it.avaliacao
            ? '<div style="font-size:18px;color:#1e293b;margin-top:8px;line-height:1.45;"><strong>Observação do encarregado:</strong> ' +
              it.avaliacao +
              "</div>"
            : "") +
          fotoHtml +
          (it.atualizadoEm
            ? '<div style="font-size:15px;color:#475569;margin-top:8px;">Avaliado em: ' +
              it.atualizadoEm +
              "</div>"
            : "") +
          (it.retornoSuperior
            ? '<div style="font-size:18px;color:#0f2942;margin-top:10px;line-height:1.45;"><strong>Retorno do supervisor:</strong> ' +
              it.retornoSuperior +
              "</div>"
            : "") +
          (it.retornoSuperiorEm
            ? '<div style="font-size:15px;color:#475569;margin-top:6px;">Respondido em: ' +
              it.retornoSuperiorEm +
              "</div>"
            : "") +
          "</div>"
        );
      })
      .join("");

    janela.document.write(
      "<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'>" +
        "<meta name='viewport' content='width=device-width,initial-scale=1'>" +
        "<title>Checklist " +
        nomeAtalho +
        "</title></head><body style='font-family:Arial,sans-serif;padding:24px;font-size:18px;color:#0f172a;'>" +
        "<h2 style='font-size:28px;margin:0 0 16px;color:#0f2942;'>Checklist " +
        nomeAtalho +
        " (" +
        setor.toUpperCase() +
        ")</h2>" +
        linhasHtml +
        "<script>setTimeout(function(){window.print();},250);<\/script>" +
        "</body></html>"
    );
    janela.document.close();
  }

  function reduzirImagemParaDataUrl(arquivo, callback) {
    const leitor = new FileReader();
    leitor.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxLado = 720;
        let largura = img.width;
        let altura = img.height;
        if (largura > maxLado || altura > maxLado) {
          if (largura >= altura) {
            altura = Math.round((altura * maxLado) / largura);
            largura = maxLado;
          } else {
            largura = Math.round((largura * maxLado) / altura);
            altura = maxLado;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = largura;
        canvas.height = altura;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, largura, altura);
        callback(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = function () {
        callback(String(ev.target.result || ""));
      };
      img.src = String(ev.target.result || "");
    };
    leitor.readAsDataURL(arquivo);
  }

  const ITENS_BALCAO_BANDEJA = [
    "Limpeza e organização",
    "Abastecimento bandejas",
    "Temperatura do balcão dentro da faixa",
    "Validade e etiquetas das bandejas conferidas"
  ];

  const ITENS_SALA_BANDEJA = [
    "Mesas, pia, piso e ralos higienizados",
    "Bandejas, filmes e etiquetas organizados",
    "Lixeira com tampa e saco trocado"
  ];

  const ITENS_DESOSSA = [
    "Serra-fita, moedor e facas higienizados",
    "Piso, paredes e ralos limpos",
    "Equipe usando EPI completo (luva de aço, avental, bota e touca)"
  ];

  const ITENS_ATENDIMENTO_BALCAO = [
    "Equipe uniformizada e postura cordial",
    "Agilidade no atendimento da fila",
    "Embalagem e pesagem corretas"
  ];

  const ITENS_CAMARA_FRIA = [
    "Temperatura dentro do padrão",
    "Porta vedando e fechando corretamente",
    "Caixas fora do chão e organizadas por validade (PVPS)"
  ];

  const ITENS_POR_ATALHO = {
    acougue: {
      "balcao bandeja": ITENS_BALCAO_BANDEJA,
      "balcao bandejas": ITENS_BALCAO_BANDEJA,
      "balcao atendimento": [
        "Vidro, inox e tábuas higienizados",
        "Cortes expostos com boa aparência e padrão",
        "Balanças limpas e funcionando",
        "Temperatura do balcão conferida"
      ],
      "sala manipulacao bandeja": ITENS_SALA_BANDEJA,
      "sala manipulacao bandejas": ITENS_SALA_BANDEJA,
      "sala dessosa": ITENS_DESOSSA,
      "sala desossa": ITENS_DESOSSA,
      "sala manipulacao artesanal": [
        "Bancadas e utensílios higienizados",
        "Temperos e insumos identificados e dentro da validade",
        "Produtos artesanais etiquetados com data de fabricação e validade"
      ],
      "recebimento mercadorias": [
        "Temperatura da carne conferida na chegada",
        "Embalagens íntegras e sem odor alterado",
        "Nota fiscal e peso conferidos"
      ],
      "atendimento balcao": ITENS_ATENDIMENTO_BALCAO,
      "area atendimento balcao": ITENS_ATENDIMENTO_BALCAO,
      "precos/cartazes": [
        "Todos os cortes com preço visível",
        "Cartazes de oferta atualizados e sem rasuras",
        "Preço da etiqueta batendo com o sistema"
      ],
      "camera fria": ITENS_CAMARA_FRIA,
      "camara fria": ITENS_CAMARA_FRIA,
      deposito: [
        "Insumos e embalagens organizados fora do chão",
        "Local limpo e sem sinais de pragas",
        "Produtos organizados por data de vencimento"
      ],
      vestiario: [
        "Limpeza e organização geral do espaço",
        "Armários fechados e sem alimentos guardados",
        "Sabonete e papel toalha abastecidos"
      ]
    }
  };

  function obterMapaSetorAtual() {
    let setorBruto =
      (typeof estado !== "undefined" && estado && estado.setorAtual) || "";
    if (!setorBruto) {
      const card = document.querySelector('section[data-tela="ck-tarefa"]');
      const match =
        card && (card.textContent || "").match(/Setor em vistoria:\s*([^\n]+)/i);
      if (match) setorBruto = match[1].trim();
    }
    const chaveSetor = normalizarChaveAtalho(setorBruto) || "acougue";
    return {
      chaveSetor: chaveSetor,
      mapa: ITENS_POR_ATALHO[chaveSetor] || {}
    };
  }

  function obterOuCriarContainerSublista() {
    const grade = document.getElementById("gridAtalhosRapidos");
    let box = document.getElementById("ckSublistaAtalho");
    if (!box) {
      box = document.createElement("div");
      box.id = "ckSublistaAtalho";
    }
    if (grade && grade.parentNode && box.previousElementSibling !== grade) {
      grade.insertAdjacentElement("afterend", box);
    }
    box.classList.remove("ck-oculto-temporario");
    box.hidden = false;
    box.style.display = "block";
    return box;
  }

  function limparSublistaAtalho() {
    const box = document.getElementById("ckSublistaAtalho");
    if (box) {
      box.hidden = true;
      box.style.display = "none";
      box.innerHTML = "";
    }
    document
      .querySelectorAll('section[data-tela="ck-tarefa"] button.ck-atalho-ativo')
      .forEach(function (b) {
        b.classList.remove("ck-atalho-ativo");
      });
  }

  function criarBotaoFoto(rotulo, usarCamera, aoSelecionar) {
    const label = document.createElement("label");
    label.className = "ck-foto-btn";
    label.textContent = rotulo;

    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    if (usarCamera) {
      input.setAttribute("capture", "environment");
    }
    input.className = "ck-foto-input";
    input.onchange = function () {
      const arquivo = input.files && input.files[0];
      if (!arquivo) return;
      reduzirImagemParaDataUrl(arquivo, function (dataUrl) {
        aoSelecionar(dataUrl);
      });
      input.value = "";
    };

    label.appendChild(input);
    return label;
  }

  function renderizarSublistaAtalho(nomeAtalho, botaoClicado) {
    injetarEstiloSublista();
    ocultarAreaAntigaTarefa();
    const box = obterOuCriarContainerSublista();
    if (!box) return;

    const infoSetor = obterMapaSetorAtual();
    const setor = infoSetor.chaveSetor;
    const mapaSetor = infoSetor.mapa;
    const chaveAtalho = normalizarChaveAtalho(nomeAtalho);
    const perguntas = mapaSetor[chaveAtalho] || [
      "Limpeza e organização",
      "Abastecimento e padrão visual"
    ];

    if (botaoClicado) {
      document
        .querySelectorAll('section[data-tela="ck-tarefa"] button.ck-atalho-ativo')
        .forEach(function (b) {
          b.classList.remove("ck-atalho-ativo");
        });
      botaoClicado.classList.add("ck-atalho-ativo");
    }

    const respostas = carregarRespostasSublista();
    const tipoChecklist =
      (typeof estado !== "undefined" && estado && estado.tipoChecklistSetor) ||
      "DIARIO";
    const chaveEstado = tipoChecklist + "::" + setor + "::" + chaveAtalho;

    if (!respostas[chaveEstado]) {
      respostas[chaveEstado] = perguntas.map(function (texto) {
        return {
          texto: texto,
          conceito: "",
          avaliacao: "",
          foto: "",
          atualizadoEm: "",
          retornoSuperior: "",
          retornoSuperiorEm: ""
        };
      });
      salvarRespostasSublista(respostas);
    }

    const lista = respostas[chaveEstado];
    const emModoRetorno = estaEmModoRetornoChecklist();
    const podeEditarRetorno = usuarioPodeEditarRetornoSupervisor();

    box.hidden = false;
    box.style.display = "block";
    box.innerHTML = "";

    const titulo = document.createElement("div");
    titulo.className = "ck-sublista-titulo";
    titulo.textContent = "Checklist " + nomeAtalho;
    box.appendChild(titulo);

    lista.forEach(function (item, idx) {
      const conceitoAtual = normalizarConceitoItem(item);

      const bloco = document.createElement("div");
      bloco.className = "ck-sublista-item";

      const topo = document.createElement("div");
      topo.className = "ck-sublista-topo";

      const txt = document.createElement("div");
      txt.className = "ck-sublista-texto";
      txt.textContent = idx + 1 + " - " + item.texto;
      topo.appendChild(txt);

      const areaConceitos = document.createElement("div");
      areaConceitos.className = "ck-conceitos-area";

      const grupo = document.createElement("div");
      grupo.className = "ck-conceitos-grupo";

      [
        { valor: "R", rotulo: "Regular", classe: "ativo-r" },
        { valor: "B", rotulo: "Bom", classe: "ativo-b" },
        { valor: "O", rotulo: "Ótimo", classe: "ativo-o" }
      ].forEach(function (op) {
        const col = document.createElement("div");
        col.className = "ck-conceito-col";

        const lbl = document.createElement("span");
        lbl.className = "ck-conceito-rotulo";
        lbl.textContent = op.rotulo;
        col.appendChild(lbl);

        const b = document.createElement("button");
        b.type = "button";
        b.title = op.rotulo;
        const ativo = conceitoAtual === op.valor;
        b.className = "ck-quad" + (ativo ? " " + op.classe : "");
        b.textContent = ativo ? op.valor : "";
        b.onclick = function () {
          item.conceito = conceitoAtual === op.valor ? "" : op.valor;
          registrarDataHoraItem(item);
          salvarRespostasSublista(respostas);
          renderizarSublistaAtalho(nomeAtalho);
        };
        col.appendChild(b);

        grupo.appendChild(col);
      });

      areaConceitos.appendChild(grupo);

      const selo = document.createElement("span");
      selo.className = "ck-selo-verificado";
      selo.hidden = !conceitoAtual;

      const seloIcone = document.createElement("span");
      seloIcone.className = "ck-selo-icone";
      seloIcone.textContent = "✓";
      selo.appendChild(seloIcone);

      const seloTexto = document.createElement("span");
      seloTexto.textContent = "VERIFICADO";
      selo.appendChild(seloTexto);

      areaConceitos.appendChild(selo);
      topo.appendChild(areaConceitos);
      bloco.appendChild(topo);

      const dataHoraEl = document.createElement("div");
      dataHoraEl.className = "ck-data-hora";
      dataHoraEl.textContent = item.atualizadoEm
        ? "Avaliado em: " + item.atualizadoEm
        : "";
      dataHoraEl.hidden = !item.atualizadoEm;

      const obsBox = document.createElement("div");
      obsBox.className = "ck-obs-box";

      const obsLabel = document.createElement("label");
      obsLabel.className = "ck-obs-label";
      obsLabel.textContent = "Observação do encarregado";
      obsBox.appendChild(obsLabel);

      const inputAval = document.createElement("textarea");
      inputAval.className = "ck-obs-input";
      inputAval.placeholder = "Digite a observação da avaliação...";
      inputAval.value = item.avaliacao || "";
      inputAval.oninput = function () {
        item.avaliacao = inputAval.value;
        registrarDataHoraItem(item);
        salvarRespostasSublista(respostas);
        dataHoraEl.textContent = item.atualizadoEm
          ? "Avaliado em: " + item.atualizadoEm
          : "";
        dataHoraEl.hidden = !item.atualizadoEm;
      };
      obsBox.appendChild(inputAval);
      bloco.appendChild(obsBox);

      const barraFoto = document.createElement("div");
      barraFoto.className = "ck-foto-barra";

      barraFoto.appendChild(
        criarBotaoFoto("Tirar foto", true, function (dataUrl) {
          item.foto = dataUrl;
          registrarDataHoraItem(item);
          salvarRespostasSublista(respostas);
          renderizarSublistaAtalho(nomeAtalho);
        })
      );

      barraFoto.appendChild(
        criarBotaoFoto("Galeria", false, function (dataUrl) {
          item.foto = dataUrl;
          registrarDataHoraItem(item);
          salvarRespostasSublista(respostas);
          renderizarSublistaAtalho(nomeAtalho);
        })
      );

      if (item.foto) {
        const prev = document.createElement("div");
        prev.className = "ck-foto-preview";

        const img = document.createElement("img");
        img.src = item.foto;
        img.alt = "Foto do item " + (idx + 1);
        prev.appendChild(img);

        const remover = document.createElement("button");
        remover.type = "button";
        remover.className = "ck-foto-remover";
        remover.textContent = "Remover";
        remover.onclick = function () {
          item.foto = "";
          registrarDataHoraItem(item);
          salvarRespostasSublista(respostas);
          renderizarSublistaAtalho(nomeAtalho);
        };
        prev.appendChild(remover);

        barraFoto.appendChild(prev);
      }

      bloco.appendChild(barraFoto);
      bloco.appendChild(dataHoraEl);

      if (emModoRetorno) {
        const retornoBox = document.createElement("div");
        retornoBox.className = "ck-retorno-box";

        const retornoLabel = document.createElement("label");
        retornoLabel.className = "ck-retorno-label";
        retornoLabel.textContent = "Retorno do supervisor (opcional)";
        retornoBox.appendChild(retornoLabel);

        const retornoDataEl = document.createElement("div");
        retornoDataEl.className = "ck-retorno-data";
        retornoDataEl.textContent = item.retornoSuperiorEm
          ? "Respondido em: " + item.retornoSuperiorEm
          : "";
        retornoDataEl.hidden = !item.retornoSuperiorEm;

        const retornoInput = document.createElement("textarea");
        retornoInput.className = "ck-retorno-input";
        retornoInput.placeholder = podeEditarRetorno
          ? "Resposta ou orientação do supervisor..."
          : "Sem retorno do supervisor até o momento.";
        retornoInput.value = item.retornoSuperior || "";
        if (!podeEditarRetorno) {
          retornoInput.readOnly = true;
        } else {
          retornoInput.oninput = function () {
            item.retornoSuperior = retornoInput.value;
            registrarDataHoraRetorno(item);
            salvarRespostasSublista(respostas);
            retornoDataEl.textContent = item.retornoSuperiorEm
              ? "Respondido em: " + item.retornoSuperiorEm
              : "";
            retornoDataEl.hidden = !item.retornoSuperiorEm;
          };
        }
        retornoBox.appendChild(retornoInput);
        retornoBox.appendChild(retornoDataEl);
        bloco.appendChild(retornoBox);
      }

      box.appendChild(bloco);
    });

    const rodape = document.createElement("div");
    rodape.className = "ck-acoes-rodape";

    const btnContinuar = document.createElement("button");
    btnContinuar.type = "button";
    btnContinuar.className = "ck-btn-continuar";
    btnContinuar.textContent = "Continuar checklist depois";
    btnContinuar.onclick = function () {
      salvarRespostasSublista(respostas);
      limparSublistaAtalho();
      if (typeof terminarVistoriaDepois === "function") {
        terminarVistoriaDepois();
      } else {
        alert("Checklist salvo para continuar depois.");
      }
    };
    rodape.appendChild(btnContinuar);

    const btnFinalizar = document.createElement("button");
    btnFinalizar.type = "button";
    btnFinalizar.className = "ck-btn-finalizar";
    btnFinalizar.textContent = "Finalizar checklist";
    btnFinalizar.onclick = function () {
      salvarRespostasSublista(respostas);
      salvarChecklistFinalizado({
        chave: chaveEstado,
        setor: setor,
        atalho: nomeAtalho,
        finalizadoEm: formatarDataHoraAgora(),
        itens: lista
      });
      limparSublistaAtalho();
      if (typeof concluirSetorAtual === "function") {
        concluirSetorAtual();
      } else {
        alert("Checklist finalizado e salvo.");
      }
    };
    rodape.appendChild(btnFinalizar);

    box.appendChild(rodape);

    if (emModoRetorno) {
      const btnPdf = document.createElement("button");
      btnPdf.type = "button";
      btnPdf.className = "ck-btn-pdf";
      btnPdf.textContent = "Gerar PDF para enviar no WhatsApp";
      btnPdf.onclick = function () {
        gerarPdfECompartilhar(nomeAtalho, setor, lista);
      };
      box.appendChild(btnPdf);
    }
  }

  injetarEstiloSublista();
  ocultarAreaAntigaTarefa();

  document.addEventListener(
    "click",
    function (ev) {
      const btnQualquer = ev.target.closest("button");
      if (btnQualquer && !btnQualquer.closest("#ckSublistaAtalho")) {
        const rotulo = normalizarChaveAtalho(btnQualquer.textContent || "");
        if (rotulo.includes("retorno") && rotulo.includes("checklist")) {
          definirModoRetornoChecklist(true);
        } else if (
          rotulo.includes("segunda") ||
          rotulo.includes("sexta") ||
          rotulo === "vistoria" ||
          rotulo === "inspecao loja"
        ) {
          definirModoRetornoChecklist(false);
        }
      }

      const btnAtalho = ev.target.closest("#gridAtalhosRapidos button");
      if (btnAtalho) {
        const texto = (btnAtalho.textContent || "").trim();
        setTimeout(function () {
          const botoes = document.querySelectorAll("#gridAtalhosRapidos button");
          let botaoAtual = null;
          botoes.forEach(function (b) {
            if ((b.textContent || "").trim() === texto) botaoAtual = b;
          });
          renderizarSublistaAtalho(texto, botaoAtual);
        }, 0);
        return;
      }

      const voltar = ev.target.closest(
        'section[data-tela="ck-tarefa"] button.btn-voltar'
      );
      if (voltar) {
        limparSublistaAtalho();
      }
    },
    true
  );
    const ID_ESTILO_RETORNO_ABAS = "ck-retorno-abas-estilo-v1";
  const ID_PAINEL_RETORNO_ABAS = "ckPainelRetornoAbas";
  let abaRetornoSelecionada = "REALIZADO";
  let chaveGrupoRetornoAberta = "";

  function injetarEstiloRetornoAbas() {
    if (document.getElementById(ID_ESTILO_RETORNO_ABAS)) return;
    const style = document.createElement("style");
    style.id = ID_ESTILO_RETORNO_ABAS;
    style.textContent = `
      .ck-ret-oculto {
        display: none !important;
      }

      #ckPainelRetornoAbas {
        margin-top: 10px;
      }

      .ck-ret-abas {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-bottom: 10px;
      }

      .ck-ret-aba-btn {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 9px 6px;
        background: #ffffff;
        color: #0f2942;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .ck-ret-aba-btn.ativa {
        background: #0f2942;
        border-color: #0f2942;
        color: #ffffff;
      }

      .ck-ret-vazio {
        padding: 14px 10px;
        text-align: center;
        background: #f8fafc;
        border: 1px dashed #cbd5e1;
        border-radius: 8px;
        color: #475569;
        font-size: 12px;
      }

      .ck-ret-card-setor {
        width: 100%;
        text-align: left;
        margin-bottom: 8px;
        padding: 11px 12px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        background: #ffffff;
        color: #0f172a;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        box-sizing: border-box;
      }

      .ck-ret-card-titulo {
        font-size: 13px;
        font-weight: 700;
        color: #0f2942;
      }

      .ck-ret-card-sub {
        font-size: 11px;
        color: #475569;
        margin-top: 2px;
      }

      .ck-ret-badge {
        font-size: 10px;
        font-weight: 700;
        padding: 3px 7px;
        border-radius: 999px;
        white-space: nowrap;
      }

      .ck-ret-badge.realizado {
        background: #dcfce7;
        color: #166534;
      }

      .ck-ret-badge.retorno {
        background: #dbeafe;
        color: #1e40af;
      }

      .ck-ret-detalhe {
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 10px;
      }

      .ck-ret-voltar-lista {
        border: none;
        border-radius: 7px;
        background: #0f2942;
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
        padding: 6px 10px;
        cursor: pointer;
        margin-bottom: 8px;
      }

      .ck-ret-atalho-titulo {
        font-size: 12px;
        font-weight: 800;
        color: #0f2942;
        margin: 10px 0 4px;
        padding-bottom: 2px;
        border-bottom: 1px solid #cbd5e1;
      }

      .ck-ret-item {
        padding: 8px 0;
        border-bottom: 1px solid #e2e8f0;
      }

      .ck-ret-item:last-child {
        border-bottom: none;
      }
    `;
    document.head.appendChild(style);
  }

  function formatarNomeSetorBonito(chaveSetor) {
    const mapa = {
      acougue: "Açougue",
      padaria: "Padaria",
      hortifruti: "Hortifruti",
      frios: "Frios",
      cozinha: "Cozinha",
      deposito: "Depósito",
      financeiro: "Financeiro",
      "frente de caixa": "Frente de Caixa",
      manutencao: "Manutenção",
      rh: "RH",
      "salao de vendas": "Salão de Vendas",
      "trocas/almoxarifado": "Trocas/Almoxarifado"
    };
    const norm = normalizarChaveAtalho(chaveSetor);
    if (mapa[norm]) return mapa[norm];
    if (!chaveSetor) return "Setor";
    return chaveSetor.charAt(0).toUpperCase() + chaveSetor.slice(1);
  }

  function formatarNomeAtalhoBonito(chaveAtalho) {
    if (!chaveAtalho) return "Checklist";
    return chaveAtalho.charAt(0).toUpperCase() + chaveAtalho.slice(1);
  }

  function extrairDataCurta(textoDataHora) {
    const match = String(textoDataHora || "").match(/(\d{2}\/\d{2}\/\d{4})/);
    if (match) return match[1];
    return new Date().toLocaleDateString("pt-BR");
  }

  function localizarSecaoRetornoVisivel() {
    const secoes = document.querySelectorAll("section[data-tela]");
    let encontrada = null;
    secoes.forEach(function (sec) {
      if (sec.hidden) return;
      const estilo = window.getComputedStyle(sec);
      if (estilo.display === "none") return;
      const tela = normalizarChaveAtalho(sec.getAttribute("data-tela") || "");
      const texto = normalizarChaveAtalho((sec.textContent || "").slice(0, 120));
      if (tela.includes("retorno") || texto.includes("retorno inspecao") || texto.includes("retorno checklist")) {
        encontrada = sec;
      }
    });
    return encontrada;
  }

  function agruparChecklistsPorSetorEData() {
    const respostas = carregarRespostasSublista();
    const grupos = {};

    Object.keys(respostas).forEach(function (chaveEstado) {
      const itens = respostas[chaveEstado];
      if (!Array.isArray(itens)) return;

      const itensPreenchidos = itens.filter(function (it) {
        return Boolean(
          normalizarConceitoItem(it) ||
            String(it.avaliacao || "").trim() ||
            it.foto ||
            String(it.retornoSuperior || "").trim()
        );
      });
      if (!itensPreenchidos.length) return;

      const partes = chaveEstado.split("::");
      const chaveSetor = partes[1] || "acougue";
      const chaveAtalho = partes[2] || "geral";
      const primeiroComData = itensPreenchidos.find(function (it) {
        return Boolean(it.atualizadoEm);
      });
      const dataDia = extrairDataCurta(
        primeiroComData ? primeiroComData.atualizadoEm : ""
      );
      const chaveGrupo = chaveSetor + "::" + dataDia;

      if (!grupos[chaveGrupo]) {
        grupos[chaveGrupo] = {
          chaveGrupo: chaveGrupo,
          chaveSetor: chaveSetor,
          nomeSetor: formatarNomeSetorBonito(chaveSetor),
          dataDia: dataDia,
          blocos: [],
          temRetorno: false
        };
      }

      const blocoTemRetorno = itensPreenchidos.some(function (it) {
        return Boolean(String(it.retornoSuperior || "").trim());
      });
      if (blocoTemRetorno) {
        grupos[chaveGrupo].temRetorno = true;
      }

      grupos[chaveGrupo].blocos.push({
        chaveAtalho: chaveAtalho,
        nomeAtalho: formatarNomeAtalhoBonito(chaveAtalho),
        itens: itensPreenchidos
      });
    });

    return Object.values(grupos);
  }

  function renderizarPainelRetornoAbas() {
    const secao = localizarSecaoRetornoVisivel();
    if (!secao) return;

    injetarEstiloRetornoAbas();

    let painel = document.getElementById(ID_PAINEL_RETORNO_ABAS);
    if (!painel || !secao.contains(painel)) {
      if (painel) painel.remove();
      painel = document.createElement("div");
      painel.id = ID_PAINEL_RETORNO_ABAS;

      const botoes = Array.from(secao.querySelectorAll("button"));
      const btnPendente = botoes.find(function (b) {
        return normalizarChaveAtalho(b.textContent || "") === "pendente";
      });
      const ancora =
        (btnPendente && btnPendente.parentElement) ||
        secao.querySelector(".btn-voltar") ||
        secao.firstElementChild;

      if (ancora && ancora.parentNode) {
        let irmao = ancora.nextElementSibling;
        while (irmao) {
          if (irmao.id !== ID_PAINEL_RETORNO_ABAS) {
            irmao.classList.add("ck-ret-oculto");
          }
          irmao = irmao.nextElementSibling;
        }
        if (btnPendente && btnPendente.parentElement === ancora) {
          ancora.classList.add("ck-ret-oculto");
        }
        ancora.insertAdjacentElement("afterend", painel);
      } else {
        secao.appendChild(painel);
      }
    }

    const todosGrupos = agruparChecklistsPorSetorEData();
    const listaRealizados = todosGrupos.filter(function (g) {
      return !g.temRetorno;
    });
    const listaRetornos = todosGrupos.filter(function (g) {
      return g.temRetorno;
    });

    painel.innerHTML = "";

    const abas = document.createElement("div");
    abas.className = "ck-ret-abas";

    const btnRealizado = document.createElement("button");
    btnRealizado.type = "button";
    btnRealizado.className =
      "ck-ret-aba-btn" + (abaRetornoSelecionada === "REALIZADO" ? " ativa" : "");
    btnRealizado.textContent = "Realizado (" + listaRealizados.length + ")";
    btnRealizado.onclick = function () {
      abaRetornoSelecionada = "REALIZADO";
      chaveGrupoRetornoAberta = "";
      renderizarPainelRetornoAbas();
    };
    abas.appendChild(btnRealizado);

    const btnRetorno = document.createElement("button");
    btnRetorno.type = "button";
    btnRetorno.className =
      "ck-ret-aba-btn" + (abaRetornoSelecionada === "RETORNO" ? " ativa" : "");
    btnRetorno.textContent = "Retorno (" + listaRetornos.length + ")";
    btnRetorno.onclick = function () {
      abaRetornoSelecionada = "RETORNO";
      chaveGrupoRetornoAberta = "";
      renderizarPainelRetornoAbas();
    };
    abas.appendChild(btnRetorno);

    painel.appendChild(abas);

    const grupoAberto = todosGrupos.find(function (g) {
      return g.chaveGrupo === chaveGrupoRetornoAberta;
    });

    if (grupoAberto) {
      const detalhe = document.createElement("div");
      detalhe.className = "ck-ret-detalhe";

      const btnVoltarLista = document.createElement("button");
      btnVoltarLista.type = "button";
      btnVoltarLista.className = "ck-ret-voltar-lista";
      btnVoltarLista.textContent = "← Voltar para lista";
      btnVoltarLista.onclick = function () {
        chaveGrupoRetornoAberta = "";
        abaRetornoSelecionada = grupoAberto.temRetorno ? "RETORNO" : "REALIZADO";
        renderizarPainelRetornoAbas();
      };
      detalhe.appendChild(btnVoltarLista);

      const titulo = document.createElement("div");
      titulo.className = "ck-sublista-titulo";
      titulo.textContent = grupoAberto.nomeSetor + " - " + grupoAberto.dataDia;
      detalhe.appendChild(titulo);

      const respostas = carregarRespostasSublista();
      const podeEditar = usuarioPodeEditarRetornoSupervisor();

      grupoAberto.blocos.forEach(function (blocoAtalho) {
        const subTitulo = document.createElement("div");
        subTitulo.className = "ck-ret-atalho-titulo";
        subTitulo.textContent = blocoAtalho.nomeAtalho;
        detalhe.appendChild(subTitulo);

        blocoAtalho.itens.forEach(function (item, idx) {
          const row = document.createElement("div");
          row.className = "ck-ret-item";

          const conceito = descreverConceito(normalizarConceitoItem(item));
          const cab = document.createElement("div");
          cab.className = "ck-sublista-texto";
          cab.textContent =
            idx + 1 + " - " + item.texto + (conceito ? " (" + conceito + ")" : "");
          row.appendChild(cab);

          if (item.avaliacao) {
            const obsTxt = document.createElement("div");
            obsTxt.className = "ck-data-hora";
            obsTxt.textContent = "Obs. encarregado: " + item.avaliacao;
            row.appendChild(obsTxt);
          }

          if (item.foto) {
            const prev = document.createElement("div");
            prev.className = "ck-foto-preview";
            prev.style.marginTop = "5px";
            const img = document.createElement("img");
            img.src = item.foto;
            img.alt = "Foto do item";
            prev.appendChild(img);
            row.appendChild(prev);
          }

          if (item.atualizadoEm) {
            const dh = document.createElement("div");
            dh.className = "ck-data-hora";
            dh.textContent = "Avaliado em: " + item.atualizadoEm;
            row.appendChild(dh);
          }

          const retornoBox = document.createElement("div");
          retornoBox.className = "ck-retorno-box";

          const retornoLabel = document.createElement("label");
          retornoLabel.className = "ck-retorno-label";
          retornoLabel.textContent = "Retorno do supervisor (opcional)";
          retornoBox.appendChild(retornoLabel);

          const retornoDataEl = document.createElement("div");
          retornoDataEl.className = "ck-retorno-data";
          retornoDataEl.textContent = item.retornoSuperiorEm
            ? "Respondido em: " + item.retornoSuperiorEm
            : "";
          retornoDataEl.hidden = !item.retornoSuperiorEm;

          const retornoInput = document.createElement("textarea");
          retornoInput.className = "ck-retorno-input";
          retornoInput.placeholder = podeEditar
            ? "Escreva o retorno para mover este setor para a aba Retorno..."
            : "Sem retorno do supervisor até o momento.";
          retornoInput.value = item.retornoSuperior || "";
          if (!podeEditar) {
            retornoInput.readOnly = true;
          } else {
            retornoInput.oninput = function () {
              item.retornoSuperior = retornoInput.value;
              registrarDataHoraRetorno(item);
              salvarRespostasSublista(respostas);
              retornoDataEl.textContent = item.retornoSuperiorEm
                ? "Respondido em: " + item.retornoSuperiorEm
                : "";
              retornoDataEl.hidden = !item.retornoSuperiorEm;
              const atualizado = agruparChecklistsPorSetorEData().find(function (g) {
                return g.chaveGrupo === grupoAberto.chaveGrupo;
              });
              const temRet = Boolean(atualizado && atualizado.temRetorno);
              abaRetornoSelecionada = temRet ? "RETORNO" : "REALIZADO";
              const qtdRealizados = agruparChecklistsPorSetorEData().filter(
                function (g) {
                  return !g.temRetorno;
                }
              ).length;
              const qtdRetornos = agruparChecklistsPorSetorEData().filter(
                function (g) {
                  return g.temRetorno;
                }
              ).length;
              btnRealizado.textContent = "Realizado (" + qtdRealizados + ")";
              btnRetorno.textContent = "Retorno (" + qtdRetornos + ")";
              btnRealizado.classList.toggle("ativa", !temRet);
              btnRetorno.classList.toggle("ativa", temRet);
            };
          }

          retornoBox.appendChild(retornoInput);
          retornoBox.appendChild(retornoDataEl);
          row.appendChild(retornoBox);
          detalhe.appendChild(row);
        });
      });

      const todosItensGrupo = grupoAberto.blocos.reduce(function (acc, b) {
        return acc.concat(b.itens);
      }, []);
      const btnPdf = document.createElement("button");
      btnPdf.type = "button";
      btnPdf.className = "ck-btn-pdf";
      btnPdf.textContent = "Gerar PDF para enviar no WhatsApp";
      btnPdf.onclick = function () {
        gerarPdfECompartilhar(
          grupoAberto.nomeSetor + " " + grupoAberto.dataDia,
          grupoAberto.nomeSetor,
          todosItensGrupo
        );
      };
      detalhe.appendChild(btnPdf);

      painel.appendChild(detalhe);
      return;
    }

    const listaExibida =
      abaRetornoSelecionada === "REALIZADO" ? listaRealizados : listaRetornos;

    if (!listaExibida.length) {
      const vazio = document.createElement("div");
      vazio.className = "ck-ret-vazio";
      vazio.textContent =
        abaRetornoSelecionada === "REALIZADO"
          ? "Nenhum setor realizado aguardando retorno."
          : "Nenhum setor com retorno do supervisor ainda.";
      painel.appendChild(vazio);
      return;
    }

    listaExibida.forEach(function (grupo) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ck-ret-card-setor";
      card.onclick = function () {
        chaveGrupoRetornoAberta = grupo.chaveGrupo;
        renderizarPainelRetornoAbas();
      };

      const info = document.createElement("div");
      const tit = document.createElement("div");
      tit.className = "ck-ret-card-titulo";
      tit.textContent = grupo.nomeSetor + " " + grupo.dataDia;
      info.appendChild(tit);

      const sub = document.createElement("div");
      sub.className = "ck-ret-card-sub";
      sub.textContent =
        grupo.blocos.length +
        (grupo.blocos.length === 1 ? " ponto avaliado" : " pontos avaliados");
      info.appendChild(sub);

      const badge = document.createElement("span");
      badge.className =
        "ck-ret-badge " + (grupo.temRetorno ? "retorno" : "realizado");
      badge.textContent = grupo.temRetorno ? "Retorno" : "Realizado";

      card.appendChild(info);
      card.appendChild(badge);
      painel.appendChild(card);
    });
  }

  document.addEventListener(
    "click",
    function (ev) {
      const btn = ev.target.closest("button");
      if (!btn || btn.closest("#" + ID_PAINEL_RETORNO_ABAS)) return;
      const rotulo = normalizarChaveAtalho(btn.textContent || "");
      if (rotulo.includes("retorno")) {
        abaRetornoSelecionada = "REALIZADO";
        chaveGrupoRetornoAberta = "";
        setTimeout(renderizarPainelRetornoAbas, 60);
      }
    },
    true
  );

  setTimeout(renderizarPainelRetornoAbas, 120);
    const URL_FIREBASE_RTDB =
    "https://" + "controle-validade-app-ba7ba-default-rtdb" + ".firebaseio.com";
  const NO_SYNC_LOJA = "controle_validade_sync_v1";
  let timerEnvioNuvem = null;
  let sincronizandoAgora = false;

  function urlNoNuvem() {
    const base = String(URL_FIREBASE_RTDB || "").replace(/\/+$/, "");
    if (!base) return "";
    return base + "/" + NO_SYNC_LOJA + ".json";
  }

  function lerListaFinalizadosLocal() {
    try {
      const salvo = localStorage.getItem(CHAVE_STORAGE_FINALIZADOS);
      const arr = salvo ? JSON.parse(salvo) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function mesclarRespostasPorHorario(localObj, remotoObj) {
    const resultado = Object.assign({}, localObj || {});
    Object.keys(remotoObj || {}).forEach(function (chave) {
      const itensRemotos = Array.isArray(remotoObj[chave])
        ? remotoObj[chave]
        : [];
      const itensLocais = Array.isArray(resultado[chave])
        ? resultado[chave]
        : [];
      if (!itensLocais.length) {
        resultado[chave] = itensRemotos;
        return;
      }
      resultado[chave] = itensRemotos.map(function (rem, idx) {
        const loc = itensLocais[idx];
        if (!loc) return rem;
        const mesclado = Object.assign({}, loc);
        if (
          rem.atualizadoEm &&
          (!loc.atualizadoEm || rem.atualizadoEm > loc.atualizadoEm)
        ) {
          mesclado.conceito = rem.conceito || "";
          mesclado.avaliacao = rem.avaliacao || "";
          mesclado.foto = rem.foto || "";
          mesclado.atualizadoEm = rem.atualizadoEm;
        }
        if (
          rem.retornoSuperiorEm &&
          (!loc.retornoSuperiorEm ||
            rem.retornoSuperiorEm > loc.retornoSuperiorEm)
        ) {
          mesclado.retornoSuperior = rem.retornoSuperior || "";
          mesclado.retornoSuperiorEm = rem.retornoSuperiorEm;
        }
        return mesclado;
      });
    });
    return resultado;
  }

  function mesclarFinalizados(locais, remotos) {
    const mapa = {};
    (locais || []).concat(remotos || []).forEach(function (reg) {
      if (!reg) return;
      const id = (reg.chave || "") + "::" + (reg.finalizadoEm || "");
      mapa[id] = reg;
    });
    return Object.values(mapa).sort(function (a, b) {
      return String(b.finalizadoEm || "").localeCompare(
        String(a.finalizadoEm || "")
      );
    });
  }

  function enviarTudoParaNuvem() {
    const endpoint = urlNoNuvem();
    if (!endpoint || sincronizandoAgora) return;
    clearTimeout(timerEnvioNuvem);
    timerEnvioNuvem = setTimeout(function () {
      const payload = {
        sublista: carregarRespostasSublista(),
        finalizados: lerListaFinalizadosLocal(),
        atualizadoEm: new Date().toISOString()
      };
      fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch(function () {});
    }, 350);
  }

  function puxarTudoDaNuvem() {
    const endpoint = urlNoNuvem();
    if (!endpoint || sincronizandoAgora) return;
    sincronizandoAgora = true;
    fetch(endpoint + "?t=" + Date.now())
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (remoto) {
        if (!remoto || typeof remoto !== "object") return;
        const localSub = carregarRespostasSublista();
        const subMesclada = mesclarRespostasPorHorario(
          localSub,
          remoto.sublista || {}
        );
        const mudouSub =
          JSON.stringify(subMesclada) !== JSON.stringify(localSub);
        if (mudouSub) {
          if (typeof estado !== "undefined" && estado) {
            estado.respostasSublista = subMesclada;
          }
          try {
            localStorage.setItem(
              CHAVE_STORAGE_SUBLISTA,
              JSON.stringify(subMesclada)
            );
          } catch (e) {}
        }

        const localFin = lerListaFinalizadosLocal();
        const finMesclado = mesclarFinalizados(
          localFin,
          Array.isArray(remoto.finalizados) ? remoto.finalizados : []
        );
        const mudouFin =
          JSON.stringify(finMesclado) !== JSON.stringify(localFin);
        if (mudouFin) {
          try {
            localStorage.setItem(
              CHAVE_STORAGE_FINALIZADOS,
              JSON.stringify(finMesclado)
            );
          } catch (e) {}
        }

        if (mudouSub || mudouFin) {
          const digitando =
            document.activeElement &&
            (document.activeElement.tagName === "TEXTAREA" ||
              document.activeElement.tagName === "INPUT");
          if (!digitando) {
            renderizarPainelRetornoAbas();
          }
        }
      })
      .catch(function () {})
      .finally(function () {
        sincronizandoAgora = false;
      });
  }

  const salvarSublistaOriginal = salvarRespostasSublista;
  salvarRespostasSublista = function (dados) {
    salvarSublistaOriginal(dados);
    enviarTudoParaNuvem();
  };

  const salvarFinalizadoOriginal = salvarChecklistFinalizado;
  salvarChecklistFinalizado = function (registro) {
    salvarFinalizadoOriginal(registro);
    enviarTudoParaNuvem();
  };

  window.addEventListener("focus", puxarTudoDaNuvem);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) puxarTudoDaNuvem();
  });
  setTimeout(puxarTudoDaNuvem, 300);
  setInterval(puxarTudoDaNuvem, 5000);
    (function aumentarLetrasRetornoESublista() {
    const id = "ck-letras-maiores-v1";
    const antigo = document.getElementById(id);
    if (antigo) antigo.remove();
    const s = document.createElement("style");
    s.id = id;
    s.textContent = `
      .ck-sublista-titulo { font-size: 22px !important; }
      .ck-ret-atalho-titulo { font-size: 19px !important; }
      .ck-sublista-texto { font-size: 18px !important; line-height: 1.4 !important; }
      .ck-data-hora,
      .ck-retorno-data { font-size: 15px !important; color: #334155 !important; }
      .ck-obs-label,
      .ck-retorno-label { font-size: 15px !important; }
      .ck-obs-input,
      .ck-retorno-input { font-size: 17px !important; min-height: 60px !important; }
      .ck-foto-preview img { width: 360px !important; max-width: 100% !important; height: 220px !important; object-fit: cover !important; border-radius: 8px !important; }
      .ck-btn-pdf { font-size: 17px !important; padding: 13px 12px !important; }
    `;
    document.head.appendChild(s);
  })();
  
    (function ativarFluxoRetornoPorItem() {
    const idEstilo = "ck-retorno-por-item-estilo-v1";
    const antigo = document.getElementById(idEstilo);
    if (antigo) antigo.remove();

    const style = document.createElement("style");
    style.id = idEstilo;
    style.textContent = `
      .ck-btn-salvar-retorno {
        display: none !important;
      }

      .ck-btn-abrir-retorno-item {
        margin-top: 8px;
        padding: 8px 12px;
        border: none;
        border-radius: 7px;
        background: #0f2942;
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }

      .ck-item-editor-retorno {
        margin-top: 8px;
        padding: 8px;
        background: #e2e8f0;
        border-left: 3px solid #0f2942;
        border-radius: 6px;
      }

      .ck-item-editor-retorno[hidden] {
        display: none !important;
      }

      .ck-btn-finalizar-obs {
        width: 100%;
        margin-top: 8px;
        padding: 10px 10px;
        border: none;
        border-radius: 7px;
        background: #16a34a;
        color: #ffffff;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }

      .ck-retorno-salvo-resumo {
        margin-top: 6px;
        padding: 7px 9px;
        background: #dcfce7;
        border-left: 3px solid #16a34a;
        border-radius: 6px;
        color: #14532d;
        font-size: 14px;
        line-height: 1.35;
      }

      .ck-retorno-em-linha {
        margin-top: 3px;
        font-size: 14px;
        font-weight: 600;
        color: #166534;
      }
    `;
    document.head.appendChild(style);

    function itemTemRetornoFinalizado(it) {
      return Boolean(
        it &&
          String(it.retornoSuperior || "").trim() &&
          (it.retornoFinalizado === true ||
            (it.retornoFinalizado !== false && Boolean(it.retornoSuperiorEm)))
      );
    }

    function listarGruposRealizados() {
      const respostas = carregarRespostasSublista();
      const grupos = {};

      Object.keys(respostas).forEach(function (chaveEstado) {
        const itens = respostas[chaveEstado];
        if (!Array.isArray(itens)) return;

        const preenchidos = itens.filter(function (it) {
          return Boolean(
            normalizarConceitoItem(it) ||
              String(it.avaliacao || "").trim() ||
              it.foto ||
              String(it.retornoSuperior || "").trim()
          );
        });
        if (!preenchidos.length) return;

        const partes = chaveEstado.split("::");
        const chaveSetor = partes[1] || "acougue";
        const chaveAtalho = partes[2] || "geral";
        const primeiroComData = preenchidos.find(function (it) {
          return Boolean(it.atualizadoEm);
        });
        const dataDia = extrairDataCurta(
          primeiroComData ? primeiroComData.atualizadoEm : ""
        );
        const chaveGrupo = chaveSetor + "::" + dataDia;

        if (!grupos[chaveGrupo]) {
          grupos[chaveGrupo] = {
            chaveGrupo: chaveGrupo,
            chaveSetor: chaveSetor,
            nomeSetor: formatarNomeSetorBonito(chaveSetor),
            dataDia: dataDia,
            blocos: []
          };
        }

        grupos[chaveGrupo].blocos.push({
          chaveAtalho: chaveAtalho,
          nomeAtalho: formatarNomeAtalhoBonito(chaveAtalho),
          itens: preenchidos
        });
      });

      return Object.values(grupos);
    }

    function listarGruposComRetornoSalvo() {
      const todos = listarGruposRealizados();
      return todos
        .map(function (g) {
          const blocosFiltrados = g.blocos
            .map(function (b) {
              const itensComRetorno = b.itens.filter(itemTemRetornoFinalizado);
              if (!itensComRetorno.length) return null;
              return {
                chaveAtalho: b.chaveAtalho,
                nomeAtalho: b.nomeAtalho,
                itens: itensComRetorno
              };
            })
            .filter(Boolean);

          if (!blocosFiltrados.length) return null;
          return {
            chaveGrupo: g.chaveGrupo,
            chaveSetor: g.chaveSetor,
            nomeSetor: g.nomeSetor,
            dataDia: g.dataDia,
            blocos: blocosFiltrados
          };
        })
        .filter(Boolean);
    }

    renderizarPainelRetornoAbas = function () {
      const secao = localizarSecaoRetornoVisivel();
      if (!secao) return;

      injetarEstiloRetornoAbas();

      let painel = document.getElementById(ID_PAINEL_RETORNO_ABAS);
      if (!painel || !secao.contains(painel)) {
        if (painel) painel.remove();
        painel = document.createElement("div");
        painel.id = ID_PAINEL_RETORNO_ABAS;

        const botoes = Array.from(secao.querySelectorAll("button"));
        const btnPendente = botoes.find(function (b) {
          return normalizarChaveAtalho(b.textContent || "") === "pendente";
        });
        const ancora =
          (btnPendente && btnPendente.parentElement) ||
          secao.querySelector(".btn-voltar") ||
          secao.firstElementChild;

        if (ancora && ancora.parentNode) {
          let irmao = ancora.nextElementSibling;
          while (irmao) {
            if (irmao.id !== ID_PAINEL_RETORNO_ABAS) {
              irmao.classList.add("ck-ret-oculto");
            }
            irmao = irmao.nextElementSibling;
          }
          if (btnPendente && btnPendente.parentElement === ancora) {
            ancora.classList.add("ck-ret-oculto");
          }
          ancora.insertAdjacentElement("afterend", painel);
        } else {
          secao.appendChild(painel);
        }
      }

      const listaRealizados = listarGruposRealizados();
      const listaRetornos = listarGruposComRetornoSalvo();
      const respostas = carregarRespostasSublista();
      const podeEditar = usuarioPodeEditarRetornoSupervisor();

      painel.innerHTML = "";

      const abas = document.createElement("div");
      abas.className = "ck-ret-abas";

      const btnRealizado = document.createElement("button");
      btnRealizado.type = "button";
      btnRealizado.className =
        "ck-ret-aba-btn" + (abaRetornoSelecionada === "REALIZADO" ? " ativa" : "");
      btnRealizado.textContent = "Realizado (" + listaRealizados.length + ")";
      btnRealizado.onclick = function () {
        abaRetornoSelecionada = "REALIZADO";
        chaveGrupoRetornoAberta = "";
        renderizarPainelRetornoAbas();
      };
      abas.appendChild(btnRealizado);

      const btnRetorno = document.createElement("button");
      btnRetorno.type = "button";
      btnRetorno.className =
        "ck-ret-aba-btn" + (abaRetornoSelecionada === "RETORNO" ? " ativa" : "");
      btnRetorno.textContent = "Retorno (" + listaRetornos.length + ")";
      btnRetorno.onclick = function () {
        abaRetornoSelecionada = "RETORNO";
        chaveGrupoRetornoAberta = "";
        renderizarPainelRetornoAbas();
      };
      abas.appendChild(btnRetorno);

      painel.appendChild(abas);

      const baseLista =
        abaRetornoSelecionada === "REALIZADO" ? listaRealizados : listaRetornos;
      const grupoAberto = baseLista.find(function (g) {
        return g.chaveGrupo === chaveGrupoRetornoAberta;
      });

      if (grupoAberto) {
        const detalhe = document.createElement("div");
        detalhe.className = "ck-ret-detalhe";

        const btnVoltarLista = document.createElement("button");
        btnVoltarLista.type = "button";
        btnVoltarLista.className = "ck-ret-voltar-lista";
        btnVoltarLista.textContent = "← Voltar para lista";
        btnVoltarLista.onclick = function () {
          chaveGrupoRetornoAberta = "";
          renderizarPainelRetornoAbas();
        };
        detalhe.appendChild(btnVoltarLista);

        const titulo = document.createElement("div");
        titulo.className = "ck-sublista-titulo";
        titulo.textContent = grupoAberto.nomeSetor + " - " + grupoAberto.dataDia;
        detalhe.appendChild(titulo);

        grupoAberto.blocos.forEach(function (blocoAtalho) {
          const subTitulo = document.createElement("div");
          subTitulo.className = "ck-ret-atalho-titulo";
          subTitulo.textContent = blocoAtalho.nomeAtalho;
          detalhe.appendChild(subTitulo);

          blocoAtalho.itens.forEach(function (item, idx) {
            const row = document.createElement("div");
            row.className = "ck-ret-item";

            const conceito = descreverConceito(normalizarConceitoItem(item));
            const cab = document.createElement("div");
            cab.className = "ck-sublista-texto";
            cab.textContent =
              idx + 1 + " - " + item.texto + (conceito ? " (" + conceito + ")" : "");
            row.appendChild(cab);

            if (item.avaliacao) {
              const obsTxt = document.createElement("div");
              obsTxt.className = "ck-data-hora";
              obsTxt.textContent = "Obs. encarregado: " + item.avaliacao;
              row.appendChild(obsTxt);
            }

            if (item.foto) {
              const prev = document.createElement("div");
              prev.className = "ck-foto-preview";
              prev.style.marginTop = "6px";
              const img = document.createElement("img");
              img.src = item.foto;
              img.alt = "Foto do item";
              prev.appendChild(img);
              row.appendChild(prev);
            }

            if (item.atualizadoEm) {
              const dh = document.createElement("div");
              dh.className = "ck-data-hora";
              dh.textContent = "Avaliado em: " + item.atualizadoEm;
              row.appendChild(dh);
            }

            if (itemTemRetornoFinalizado(item)) {
              const resumoRet = document.createElement("div");
              resumoRet.className = "ck-retorno-salvo-resumo";
              resumoRet.textContent = "Retorno: " + item.retornoSuperior;
              row.appendChild(resumoRet);

              if (item.retornoSuperiorEm) {
                const retEm = document.createElement("div");
                retEm.className = "ck-retorno-em-linha";
                retEm.textContent = "Retorno em: " + item.retornoSuperiorEm;
                row.appendChild(retEm);
              }
            }

            if (abaRetornoSelecionada === "REALIZADO" && podeEditar) {
              const btnAbrirRetorno = document.createElement("button");
              btnAbrirRetorno.type = "button";
              btnAbrirRetorno.className = "ck-btn-abrir-retorno-item";
              btnAbrirRetorno.textContent = "Retorno supervisor";
              row.appendChild(btnAbrirRetorno);

              const editor = document.createElement("div");
              editor.className = "ck-item-editor-retorno";
              editor.hidden = true;

              const lbl = document.createElement("label");
              lbl.className = "ck-retorno-label";
              lbl.textContent = "Escreva o retorno";
              editor.appendChild(lbl);

              const campo = document.createElement("textarea");
              campo.className = "ck-retorno-input";
              campo.placeholder = "Escreva o retorno";
              campo.value = item.retornoSuperior || "";
              editor.appendChild(campo);

              const btnFinalizarObs = document.createElement("button");
              btnFinalizarObs.type = "button";
              btnFinalizarObs.className = "ck-btn-finalizar-obs";
              btnFinalizarObs.textContent = "Finalizar observação";
              btnFinalizarObs.onclick = function () {
                const texto = String(campo.value || "").trim();
                if (!texto) {
                  item.retornoSuperior = "";
                  item.retornoSuperiorEm = "";
                  item.retornoFinalizado = false;
                } else {
                  item.retornoSuperior = texto;
                  item.retornoSuperiorEm = formatarDataHoraAgora();
                  item.retornoFinalizado = true;
                }
                salvarRespostasSublista(respostas);
                if (typeof enviarTudoParaNuvem === "function") {
                  enviarTudoParaNuvem();
                }
                renderizarPainelRetornoAbas();
              };
              editor.appendChild(btnFinalizarObs);

              btnAbrirRetorno.onclick = function () {
                editor.hidden = !editor.hidden;
                if (!editor.hidden) {
                  campo.focus();
                }
              };

              row.appendChild(editor);
            }

            detalhe.appendChild(row);
          });
        });

        const todosItensGrupo = grupoAberto.blocos.reduce(function (acc, b) {
          return acc.concat(b.itens);
        }, []);
        const btnPdf = document.createElement("button");
        btnPdf.type = "button";
        btnPdf.className = "ck-btn-pdf";
        btnPdf.textContent = "Gerar PDF para enviar no WhatsApp";
        btnPdf.onclick = function () {
          gerarPdfECompartilhar(
            grupoAberto.nomeSetor + " " + grupoAberto.dataDia,
            grupoAberto.nomeSetor,
            todosItensGrupo
          );
        };
        detalhe.appendChild(btnPdf);

        painel.appendChild(detalhe);
        return;
      }

      if (!baseLista.length) {
        const vazio = document.createElement("div");
        vazio.className = "ck-ret-vazio";
        vazio.textContent =
          abaRetornoSelecionada === "REALIZADO"
            ? "Nenhum checklist realizado até o momento."
            : "Nenhum item com observação finalizada pelo supervisor ainda.";
        painel.appendChild(vazio);
        return;
      }

      baseLista.forEach(function (grupo) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "ck-ret-card-setor";
        card.onclick = function () {
          chaveGrupoRetornoAberta = grupo.chaveGrupo;
          renderizarPainelRetornoAbas();
        };

        const info = document.createElement("div");
        const tit = document.createElement("div");
        tit.className = "ck-ret-card-titulo";
        tit.textContent = grupo.nomeSetor + " " + grupo.dataDia;
        info.appendChild(tit);

        const qtdItens = grupo.blocos.reduce(function (acc, b) {
          return acc + b.itens.length;
        }, 0);
        const sub = document.createElement("div");
        sub.className = "ck-ret-card-sub";
        sub.textContent =
          abaRetornoSelecionada === "REALIZADO"
            ? grupo.blocos.length +
              (grupo.blocos.length === 1 ? " ponto avaliado" : " pontos avaliados")
            : qtdItens +
              (qtdItens === 1
                ? " item com retorno salvo"
                : " itens com retorno salvo");
        info.appendChild(sub);

        const badge = document.createElement("span");
        badge.className =
          "ck-ret-badge " +
          (abaRetornoSelecionada === "RETORNO" ? "retorno" : "realizado");
        badge.textContent =
          abaRetornoSelecionada === "RETORNO" ? "Retorno" : "Realizado";

        card.appendChild(info);
        card.appendChild(badge);
        painel.appendChild(card);
      });
    };

    renderizarPainelRetornoAbas();
  })();

})();
