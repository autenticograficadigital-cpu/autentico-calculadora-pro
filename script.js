const display = document.getElementById("display");
const expression = document.getElementById("expression");
const keypad = document.getElementById("keypad");
const converter = document.getElementById("converter");
const historyList = document.getElementById("historyList");
let current = "0";
let expressionText = "";
let justCalculated = false;
let memory = 0;
let angleMode = "RAD";
let history = [];

function formatNumber(value) {
  if (!Number.isFinite(value)) return "Erro";
  if (Math.abs(value) >= 1e12 || (Math.abs(value) > 0 && Math.abs(value) < 1e-9)) {
    return value.toExponential(8).replace(/\.?0+e/, "e");
  }
  return Number.parseFloat(value.toPrecision(12)).toLocaleString("pt-BR", {
    maximumFractionDigits: 10,
    useGrouping: false
  });
}

function updateDisplay() {
  display.value = current;
  expression.textContent = expressionText;
}

function normalizeExpression(input) {
  let result = input
    .replace(/π/g, "Math.PI")
    .replace(/\be\b/g, "Math.E")
    .replace(/√\(/g, "Math.sqrt(")
    .replace(/log\(/g, "Math.log10(")
    .replace(/ln\(/g, "Math.log(")
    .replace(/\^/g, "**");

  if (angleMode === "RAD") {
    result = result
      .replace(/sin\(/g, "Math.sin(")
      .replace(/cos\(/g, "Math.cos(")
      .replace(/tan\(/g, "Math.tan(");
  } else {
    result = result
      .replace(/sin\(/g, "Math.sin((")
      .replace(/cos\(/g, "Math.cos((")
      .replace(/tan\(/g, "Math.tan((")
      .replace(/Math\.sin\(\(([^()]*)\)/g, "Math.sin(($1)*Math.PI/180)")
      .replace(/Math\.cos\(\(([^()]*)\)/g, "Math.cos(($1)*Math.PI/180)")
      .replace(/Math\.tan\(\(([^()]*)\)/g, "Math.tan(($1)*Math.PI/180)");
  }

  result = result.replace(/%/g, "/100");
  return result;
}

function calculate() {
  if (!expressionText) return;
  try {
    const source = normalizeExpression(expressionText);
    const result = Function(`"use strict"; return (${source})`)();
    const formatted = formatNumber(result);
    addHistory(expressionText, formatted);
    expressionText = "";
    current = formatted;
    justCalculated = true;
  } catch {
    current = "Erro";
  }
  updateDisplay();
}

function addHistory(expr, result) {
  history.unshift({ expr, result });
  history = history.slice(0, 8);
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = history.map(item =>
    `<div class="history-item"><span>${item.expr}</span><strong>${item.result}</strong></div>`
  ).join("");
}

keypad.addEventListener("click", (event) => {
  const key = event.target.closest(".key");
  if (!key) return;

  if (key.dataset.action === "clear") {
    current = "0";
    expressionText = "";
  } else if (key.dataset.action === "clear-entry") {
    current = "0";
  } else if (key.dataset.action === "backspace") {
    if (justCalculated) {
      current = "0";
      justCalculated = false;
    } else {
      expressionText = expressionText.slice(0, -1);
      current = expressionText || "0";
    }
  } else if (key.dataset.action === "equals") {
    calculate();
  } else if (key.dataset.action === "paren") {
    const open = (expressionText.match(/\(/g) || []).length;
    const close = (expressionText.match(/\)/g) || []).length;
    expressionText += open > close ? ")" : "(";
  } else if (key.dataset.value) {
    if (justCalculated && /[\d.πe]/.test(key.dataset.value)) {
      expressionText = "";
      current = "0";
      justCalculated = false;
    } else if (justCalculated) {
      expressionText = current.replace(",", ".");
      justCalculated = false;
    }
    expressionText += key.dataset.value;
  }

  if (!["clear", "clear-entry", "backspace", "equals"].includes(key.dataset.action)) {
    current = expressionText || "0";
  }
  updateDisplay();
});

document.getElementById("angleMode").addEventListener("click", (event) => {
  angleMode = angleMode === "RAD" ? "GRA" : "RAD";
  event.currentTarget.textContent = angleMode;
});

document.getElementById("memoryClear").addEventListener("click", () => {
  memory = 0;
});

document.getElementById("clearHistory").addEventListener("click", () => {
  history = [];
  renderHistory();
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".mode-button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const mode = button.dataset.mode;
    const title = document.getElementById("modeTitle");

    if (mode === "converter") {
      keypad.hidden = true;
      converter.hidden = false;
      title.textContent = "Conversor de unidades";
    } else {
      keypad.hidden = false;
      converter.hidden = true;
      title.textContent = mode === "basic" ? "Calculadora básica" : "Calculadora científica";
      keypad.classList.toggle("scientific-keypad", mode === "scientific");
      keypad.classList.toggle("basic-keypad", mode === "basic");
    }
  });
});

document.getElementById("themeButton").addEventListener("click", () => {
  document.body.classList.toggle("dark");
});

const units = {
  length: [
    ["Metros", "m", 1],
    ["Quilômetros", "km", 1000],
    ["Centímetros", "cm", 0.01],
    ["Milhas", "mi", 1609.344],
    ["Pés", "ft", 0.3048]
  ],
  weight: [
    ["Quilogramas", "kg", 1],
    ["Gramas", "g", 0.001],
    ["Libras", "lb", 0.45359237],
    ["Onças", "oz", 0.028349523]
  ],
  temperature: [
    ["Celsius", "°C", "c"],
    ["Fahrenheit", "°F", "f"],
    ["Kelvin", "K", "k"]
  ]
};

let converterCategory = "length";
const fromUnit = document.getElementById("fromUnit");
const toUnit = document.getElementById("toUnit");
const fromValue = document.getElementById("fromValue");
const toValue = document.getElementById("toValue");

function populateUnits() {
  const options = units[converterCategory];
  const html = options.map((unit, index) => `<option value="${index}">${unit[0]} (${unit[1]})</option>`).join("");
  fromUnit.innerHTML = html;
  toUnit.innerHTML = html;
  toUnit.selectedIndex = 1;
  convertUnits();
}

function convertUnits() {
  const value = Number.parseFloat(fromValue.value);
  if (!Number.isFinite(value)) {
    toValue.value = "";
    return;
  }

  if (converterCategory === "temperature") {
    const from = units.temperature[fromUnit.selectedIndex][2];
    const to = units.temperature[toUnit.selectedIndex][2];
    let celsius = value;
    if (from === "f") celsius = (value - 32) * 5 / 9;
    if (from === "k") celsius = value - 273.15;
    let result = celsius;
    if (to === "f") result = celsius * 9 / 5 + 32;
    if (to === "k") result = celsius + 273.15;
    toValue.value = Number.parseFloat(result.toFixed(6));
  } else {
    const fromFactor = units[converterCategory][fromUnit.selectedIndex][2];
    const toFactor = units[converterCategory][toUnit.selectedIndex][2];
    toValue.value = Number.parseFloat((value * fromFactor / toFactor).toPrecision(10));
  }
}

document.querySelectorAll(".converter-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".converter-tab").forEach((item) => item.classList.remove("active"));
    tab.classList.add("active");
    converterCategory = tab.dataset.category;
    populateUnits();
  });
});

[fromValue, fromUnit, toUnit].forEach((element) => element.addEventListener("input", convertUnits));
document.getElementById("swapUnits").addEventListener("click", () => {
  const oldFrom = fromUnit.selectedIndex;
  fromUnit.selectedIndex = toUnit.selectedIndex;
  toUnit.selectedIndex = oldFrom;
  convertUnits();
});

window.addEventListener("keydown", (event) => {
  const allowed = "0123456789.+-*/%()";
  if (allowed.includes(event.key)) {
    if (justCalculated && /[\d.]/.test(event.key)) {
      expressionText = "";
      justCalculated = false;
    }
    expressionText += event.key;
    current = expressionText;
    updateDisplay();
  } else if (event.key === "Enter" || event.key === "=") {
    calculate();
  } else if (event.key === "Backspace") {
    expressionText = expressionText.slice(0, -1);
    current = expressionText || "0";
    updateDisplay();
  } else if (event.key === "Escape") {
    expressionText = "";
    current = "0";
    updateDisplay();
  }
});

populateUnits();
updateDisplay();
