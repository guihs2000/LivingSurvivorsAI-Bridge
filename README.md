# Living Survivors AI — Bridge Server (IA + Voz para Project Zomboid Build 42)

Este é o servidor local gratuito que conecta o mod **Living Survivors AI** (da Steam Workshop) à Inteligência Artificial (**Google Gemini** — com plano gratuito!) e ao motor de **vozes exclusivas** dos personagens.

---

## Como Instalar e Usar (Passo a Passo Rápido)

### 1. Instale o Node.js (apenas na primeira vez)
Baixe e instale a versão **LTS** gratuita em: https://nodejs.org/

### 2. Crie sua chave gratuita da API Gemini
1. Acesse: https://aistudio.google.com/apikey
2. Faça login com sua conta Google e clique em **"Create API Key"**.
3. Copie a chave gerada (ela é gratuita e fica salva **somente no seu PC**).

### 3. Inicie o servidor antes de abrir o Project Zomboid
1. Extraia este ZIP em qualquer pasta do seu computador.
2. Dê clique duplo em **`iniciar_servidor.bat`**.
3. O navegador abrirá automaticamente em `http://localhost:3000`.
4. Cole sua chave da API Gemini no painel e clique em **Salvar**.
5. Mantenha a janela preta do servidor aberta enquanto joga Project Zomboid!

---

## Controles no Jogo
- **Tecla `[K]`**: Abrir / Fechar o Walkie-Talkie
- **Tecla `[V]`**: Falar pelo microfone com o NPC (aperte para começar, aperte de novo para enviar)
- **Botão `Falar c/ Todos`** (ou clique direito no mundo): Dar ordens táticas para todos os aliados próximos (até 18m)

---

## Privacidade e Segurança
- Sua chave de API fica salva **apenas localmente** em `config.json` no seu computador.
- Este servidor roda 100% em `localhost` (seu próprio PC) e não envia seus dados para terceiros.
