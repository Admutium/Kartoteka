import { test, expect } from "@playwright/test";
test("Первый запуск, изоляция примеров и сохранение личной карточки", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("Добавьте первый документ")).toBeVisible();
  await expect(page.getByText("Демо-режим")).toHaveCount(0);
  await page.getByText("Создать карточку").click();
  await page
    .getByPlaceholder("Например, аренда помещения")
    .fill("Личный документ");
  await page.getByLabel("Метки через запятую").fill("Тестовая метка");
  await page.getByText("Сохранить", { exact: true }).click();
  await expect(page.locator(".doc")).toHaveCount(1);
  await page.getByText("Настройки").click();
  const demo = page.getByRole("switch");
  await demo.click();
  await expect(demo).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator(".doc")).toHaveCount(12);
  await expect(page.getByText("Личный документ")).toHaveCount(0);
  await page.getByText("Настройки").click();
  await demo.click();
  await expect(demo).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Личный документ")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Личный документ")).toBeVisible();
  await page.locator(".search input").fill("тестовая метка");
  await expect(page.locator(".doc")).toHaveCount(1);
});
test("Цвет только у своей организации, фильтры, темы и связи", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("kartoteka-demo-enabled", "yes"),
  );
  await page.goto("/");
  await expect(page.locator(".partner .company")).toHaveCount(0);
  await expect(page.locator(".title .company").first()).toHaveText(
    "ООО «Маяк»",
  );
  await page.getByRole("button", { name: "Тёмная тема" }).click();
  await page.getByText("Акты", { exact: true }).click();
  await expect(page.locator(".doc")).toHaveCount(1);
  await page.locator(".doc").first().click();
  await expect(page.getByText("Связанные документы")).toBeVisible();
  await page
    .getByText("Безвозмездное пользование проектором", { exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Безвозмездное пользование проектором" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveClass("dark");
});
test("Обработка пути из Windows и защита от невольной загрузки", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const app = window as any;
    app.runtime = {
      OnFileDrop: (f: unknown) => (app.dropFile = f),
      OnFileDropOff() {},
      WindowIsMaximised: async () => false,
    };
    app.go = {
      main: {
        App: {
          CheckFile: async () => {},
          Load: async () => "",
          Save: async () => {},
          ChooseFolder: async () => "Z:\\Каталог",
        },
      },
    };
  });
  await page.goto("/");
  await expect(page.getByText("Добавьте первый документ")).toBeVisible();
  const prevent = await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(["text"], "Тест.txt"));
    const ok = window.dispatchEvent(
      new DragEvent("drop", {
        dataTransfer: dt,
        cancelable: true,
        bubbles: true,
      }),
    );
    (window as any).dropFile(10, 10, ["C:\\Test\\Тест.txt"]);
    return !ok;
  });
  expect(prevent).toBe(true);
  await expect(page.getByText("Тест.txt", { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder("Например, аренда помещения")).toHaveValue(
    "Тест",
  );
  await page.keyboard.press("Escape");
  await page.getByText("Настройки").click();
  await page.getByText("Копировать в папку").click();
  await expect(page.getByText("Z:\\Каталог", { exact: true })).toBeVisible();
  await page.getByText("Запоминать путь").click();
  await expect(page.getByText("Z:\\Каталог", { exact: true })).toHaveCount(0);
});
