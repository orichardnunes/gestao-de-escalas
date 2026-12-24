#!/bin/sh
# junta src/*.js em um único arquivo para colar no Apps Script
cd "$(dirname "$0")" && mkdir -p dist && cat src/1_Motor.js src/2_Importador.js src/3_Padrao.js src/4_Planilha.js > dist/Codigo.gs && cp src/Painel.html dist/Painel.html && cp appsscript.json dist/ && node --check src/4_Planilha.js && wc -l dist/*
