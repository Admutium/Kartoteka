package main

import (
	"context"
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed all:frontend/dist
var assets embed.FS

type App struct {
	ctx context.Context
	dir string
	mu  sync.Mutex
}

func (a *App) startup(ctx context.Context) { a.ctx = ctx }
func (a *App) library(name string) (string, error) {
	if name != "personal" && name != "demo" {
		return "", fmt.Errorf("Неизвестная библиотека")
	}
	return filepath.Join(a.dir, name+".json"), nil
}
func (a *App) Load(name string) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	p, e := a.library(name)
	if e != nil {
		return "", e
	}
	b, e := os.ReadFile(p)
	if os.IsNotExist(e) {
		return "", nil
	}
	if e != nil {
		return "", e
	}
	return string(b), nil
}
func (a *App) Save(name, data string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.saveLocked(name, data)
}
func (a *App) saveLocked(name, data string) error {
	p, e := a.library(name)
	if e != nil {
		return e
	}
	if !json.Valid([]byte(data)) {
		return fmt.Errorf("Ошибка данных")
	}
	if e = os.MkdirAll(a.dir, 0700); e != nil {
		return e
	}
	f, e := os.CreateTemp(a.dir, "pending-*")
	if e != nil {
		return e
	}
	defer os.Remove(f.Name())
	_, e = f.WriteString(data)
	if e == nil {
		e = f.Sync()
	}
	ce := f.Close()
	if e != nil {
		return e
	}
	if ce != nil {
		return ce
	}
	return os.Rename(f.Name(), p)
}
func (a *App) Pick() ([]string, error) {
	return runtime.OpenMultipleFilesDialog(a.ctx, runtime.OpenDialogOptions{Title: "Выбрать документы", Filters: []runtime.FileFilter{
		{DisplayName: "Документы и сканы", Pattern: "*.pdf;*.docx;*.doc;*.rtf;*.xlsx;*.xls;*.png;*.jpg;*.jpeg;*.txt;*.odt;*.ods;*.tif;*.tiff"},
		{DisplayName: "Все файлы", Pattern: "*.*"},
	}})
}
func (a *App) Reveal(p string) error {
	if !filepath.IsAbs(p) || strings.HasPrefix(p, "\\\\?") || strings.HasPrefix(p, "\\\\.") {
		return fmt.Errorf("Некорректный путь")
	}
	info, e := os.Stat(p)
	if e != nil || info.IsDir() {
		return fmt.Errorf("Файл недоступен. Проверьте путь или подключение диска")
	}
	return exec.Command(filepath.Join(os.Getenv("SystemRoot"), "explorer.exe"), "/select,", filepath.Clean(p)).Start()
}
func main() {
	dir, e := os.UserConfigDir()
	if e != nil {
		panic(e)
	}
	app := &App{dir: filepath.Join(dir, "KartotekaLocal")}
	e = wails.Run(&options.App{Title: "Картотека", Frameless: true, DragAndDrop: &options.DragAndDrop{EnableFileDrop: true}, Windows: &windows.Options{DisableFramelessWindowDecorations: true}, Width: 1320, Height: 840, MinWidth: 920, MinHeight: 620, BackgroundColour: &options.RGBA{R: 255, G: 255, B: 255, A: 255}, AssetServer: &assetserver.Options{Assets: assets}, OnStartup: app.startup, Bind: []interface{}{app}})
	if e != nil {
		panic(e)
	}
}

func (a *App) ChooseFolder() (string, error) {
	return runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{Title: "Куда копировать новые документы", CanCreateDirectories: true})
}
func (a *App) CheckFile(path string) error {
	if !filepath.IsAbs(path) || strings.HasPrefix(path, "\\\\?") || strings.HasPrefix(path, "\\\\.") {
		return fmt.Errorf("Выберите файл на диске")
	}
	f, e := os.Stat(path)
	if e != nil {
		return fmt.Errorf("Нет доступа к файлу. Проверьте путь и подключение диска")
	}
	if !f.Mode().IsRegular() {
		return fmt.Errorf("Перетащите файл, а не папку")
	}
	return nil
}

// Publish only a complete file. MoveFile on Windows fails if a destination exists.
func copyNew(src, dir, stem string) (string, error) {
	info, e := os.Stat(dir)
	if e != nil || !info.IsDir() || !filepath.IsAbs(dir) {
		return "", fmt.Errorf("Папка для копий недоступна. Проверьте настройки")
	}
	f, e := os.Open(src)
	if e != nil {
		return "", e
	}
	defer f.Close()
	before, e := f.Stat()
	if e != nil || !before.Mode().IsRegular() {
		return "", fmt.Errorf("Ожидался файл")
	}
	if len([]rune(stem)) > 145 {
		stem = string([]rune(stem)[:145])
	}
	stem = strings.TrimRight(strings.Map(func(r rune) rune {
		if r < 32 || strings.ContainsRune("\\/:*?\"<>|", r) {
			return '-'
		}
		return r
	}, stem), ". ")
	if stem == "" {
		stem = "Документ"
	}
	ext := filepath.Ext(src)
	temp, e := os.CreateTemp(dir, ".kartoteka-*.part")
	if e != nil {
		return "", e
	}
	defer os.Remove(temp.Name())
	n, e := io.Copy(temp, f)
	if e == nil {
		e = temp.Sync()
	}
	ce := temp.Close()
	if e != nil {
		return "", e
	}
	if ce != nil {
		return "", ce
	}
	after, e := f.Stat()
	if e != nil || n != before.Size() || n != after.Size() || !before.ModTime().Equal(after.ModTime()) {
		return "", fmt.Errorf("Исходный файл изменился во время копирования")
	}
	from, e := syscall.UTF16PtrFromString(temp.Name())
	if e != nil {
		return "", e
	}
	for i := 1; i < 10000; i++ {
		suffix := ""
		if i > 1 {
			suffix = fmt.Sprintf(" (%d)", i)
		}
		dst := filepath.Join(dir, stem+suffix+ext)
		to, e := syscall.UTF16PtrFromString(dst)
		if e != nil {
			return "", e
		}
		e = syscall.MoveFile(from, to)
		if e == nil {
			return dst, nil
		}
		if !os.IsExist(e) {
			return "", e
		}
	}
	return "", fmt.Errorf("Слишком много совпадающих имён")
}

func (a *App) ImportCopy(name, data, stem string) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	p, e := a.library(name)
	if e != nil {
		return "", e
	}
	raw, e := os.ReadFile(p)
	if e != nil {
		return "", fmt.Errorf("Проверьте папку в настройках")
	}
	var configured struct {
		Storage struct{ Mode, Folder string }
		Docs    []struct{ ID, File string }
	}
	if json.Unmarshal(raw, &configured) != nil || configured.Storage.Mode != "copy" || configured.Storage.Folder == "" {
		return "", fmt.Errorf("Сначала выберите папку для копий")
	}
	var lib map[string]json.RawMessage
	var docs []map[string]json.RawMessage
	if json.Unmarshal([]byte(data), &lib) != nil || json.Unmarshal(lib["docs"], &docs) != nil || len(docs) == 0 {
		return "", fmt.Errorf("Нет данных карточки")
	}
	var src, id string
	if json.Unmarshal(docs[0]["file"], &src) != nil || json.Unmarshal(docs[0]["id"], &id) != nil {
		return "", fmt.Errorf("Не выбран файл")
	}
	for _, prev := range configured.Docs {
		if prev.ID == id && strings.EqualFold(prev.File, src) {
			return "", fmt.Errorf("Этот файл уже прикреплён")
		}
	}
	if e = a.CheckFile(src); e != nil {
		return "", e
	}
	dst, e := copyNew(src, configured.Storage.Folder, stem)
	if e != nil {
		return "", fmt.Errorf("Не удалось создать копию. Проверьте файл, свободное место и доступ к папке")
	}
	docs[0]["file"], _ = json.Marshal(dst)
	docs[0]["copied"] = json.RawMessage("true")
	lib["docs"], _ = json.Marshal(docs)
	updated, e := json.Marshal(lib)
	if e == nil {
		e = a.saveLocked(name, string(updated))
	}
	if e != nil {
		return "", fmt.Errorf("Копия создана в выбранной папке, но карточка не записана")
	}
	return string(updated), nil
}
