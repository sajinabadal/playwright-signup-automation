# Signup Automation – Playwright

## 1. Project Overview
This project contains browser automation tests developed using Playwright with JavaScript.

## 2. Prerequisites
- Node.js
- npm
- Visual Studio Code
- Playwright

## 3. Installation

Install project dependencies:

```bash
npm install
```

Install Chromium:

```bash
npx playwright install chromium
```

## 4. Execute Tests

Run tests:

```bash
npx playwright test
```

Run tests with the browser visible:

```bash
npx playwright test --headed
```

## 5. Generate Test Report

```bash
npx playwright test --reporter=html
```

View the report:

```bash
npx playwright show-report
```

## 6. Project Structure

- `tests/`: Automation test scripts.
- `playwright.config.js`: Playwright configuration.
- `test-results/`: Test execution artifacts.
- `package.json`: Project dependencies and scripts.
