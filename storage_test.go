package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStorage(t *testing.T) {
	dir := t.TempDir()
	a := &App{dir: filepath.Join(dir, "База")}
	dest := filepath.Join(dir, "Копии")
	os.Mkdir(dest, 0700)
	src := filepath.Join(dir, "Образец.txt")
	os.WriteFile(src, []byte("оригинал"), 0600)
	rec := func(mode, id string) string {
		b, _ := json.Marshal(map[string]any{"storage": map[string]string{"mode": mode, "folder": dest}, "docs": []any{map[string]any{"id": id, "file": src, "tags": []string{"Метка"}}}})
		return string(b)
	}
	if err := a.Save("personal", rec("link", "a")); err != nil {
		t.Fatal(err)
	}
	if _, err := a.ImportCopy("personal", rec("copy", "b"), "Тест"); err == nil {
		t.Fatal("unexpected copy")
	}
	if items, _ := os.ReadDir(dest); len(items) != 0 {
		t.Fatal("link must not copy")
	}
	if err := a.Save("personal", rec("copy", "a")); err != nil {
		t.Fatal(err)
	}
	if _, err := a.ImportCopy("personal", rec("copy", "a"), "Тест"); err == nil {
		t.Fatal("unchanged file")
	}
	for i, id := range []string{"b", "c"} {
		saved, err := a.ImportCopy("personal", rec("copy", id), "Тест")
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(saved, "Метка") || !strings.Contains(saved, "Копии") {
			t.Fatal(saved)
		}
		path := filepath.Join(dest, []string{"Тест.txt", "Тест (2).txt"}[i])
		if b, e := os.ReadFile(path); e != nil || string(b) != "оригинал" {
			t.Fatal(path, e)
		}
	}
	if b, _ := os.ReadFile(src); string(b) != "оригинал" {
		t.Fatal("original changed")
	}
	if err := a.CheckFile(dest); err == nil {
		t.Fatal("folder accepted")
	}
	if _, err := copyNew(src, filepath.Join(dest, "missing"), "copy"); err == nil {
		t.Fatal("expected unavailable directory")
	}
	if raw, _ := a.Load("demo"); raw != "" {
		t.Fatal("library mix")
	}
}
