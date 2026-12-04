package format

import (
	"archive/zip"
	"bytes"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"
)

func TestPresentationChartWorkbookValidation(t *testing.T) {
	const relationNamespace = "http://schemas.openxmlformats.org/package/2006/relationships"
	const transitional = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
	const strict = "http://purl.oclc.org/ooxml/officeDocument/relationships"
	const chartRels = "ppt/charts/_rels/chart1.xml.rels"
	const workbookPart = "ppt/embeddings/Microsoft_Excel_Worksheet.xlsx"
	const chartTarget = "../embeddings/Microsoft_Excel_Worksheet.xlsx"
	const manifest = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
	  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
	  <Default Extension="xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/>
	  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
	  <Override PartName="/ppt/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
	</Types>`
	workbook, err := os.ReadFile(filepath.Join("..", "..", "testdata", "workbook.xlsx"))
	if err != nil {
		t.Fatal(err)
	}
	pptx, _ := Lookup("pptx")
	for _, tc := range []struct {
		name, owner, kind, target, mode string
		partBudget                      int
		badWorkbook, wantError          bool
	}{
		{name: "transitional chart", owner: chartRels, kind: transitional + "/package", target: chartTarget},
		{name: "strict chart", owner: chartRels, kind: strict + "/package", target: chartTarget},
		{name: "slide package", owner: "ppt/slides/_rels/slide1.xml.rels", kind: transitional + "/package", target: chartTarget, wantError: true},
		{name: "OLE relationship", owner: chartRels, kind: transitional + "/oleObject", target: chartTarget, wantError: true},
		{name: "external workbook", owner: chartRels, kind: transitional + "/package", target: "https://example.invalid/workbook.xlsx", mode: "External", wantError: true},
		{name: "orphan workbook", owner: chartRels, kind: transitional + "/package", target: "../embeddings/other.xlsx", wantError: true},
		{name: "invalid nested package", owner: chartRels, kind: transitional + "/package", target: chartTarget, badWorkbook: true, wantError: true},
		{name: "nested members share the budget", owner: chartRels, kind: transitional + "/package", target: chartTarget, partBudget: 3994, wantError: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			files := map[string]string{
				"[Content_Types].xml": manifest,
				"_rels/.rels": `<Relationships xmlns="` + relationNamespace +
					`"><Relationship Id="rId1" Type="` + transitional + `/officeDocument" Target="ppt/presentation.xml"/></Relationships>`,
				"ppt/presentation.xml":  `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`,
				"ppt/charts/chart1.xml": `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"/>`,
				tc.owner: `<Relationships xmlns="` + relationNamespace +
					`"><Relationship Id="rId1" Type="` + tc.kind + `" Target="` + tc.target + `" TargetMode="` + tc.mode + `"/></Relationships>`,
				workbookPart: string(workbook),
			}
			if tc.badWorkbook {
				files[workbookPart] = "not a workbook"
			}
			var archive bytes.Buffer
			writer := zip.NewWriter(&archive)
			for name, data := range files {
				part, err := writer.Create(name)
				if err != nil {
					t.Fatal(err)
				}
				if _, err := io.WriteString(part, data); err != nil {
					t.Fatal(err)
				}
			}
			if err := writer.Close(); err != nil {
				t.Fatal(err)
			}
			err := validateZip(bytes.NewReader(archive.Bytes()), pptx, int64(archive.Len()), &packageUsage{members: tc.partBudget})
			if tc.wantError && !errors.Is(err, ErrInvalid) || !tc.wantError && err != nil {
				t.Fatalf("validateZip() = %v, want error %v", err, tc.wantError)
			}
		})
	}
}
