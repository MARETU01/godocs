package format

import (
	"bufio"
	"encoding/csv"
	"errors"
	"io"
)

// ValidateCSV checks edited CSV. Uploads may still contain text that needs repair.
func ValidateCSV(r io.Reader) error {
	input := bufio.NewReader(r)
	if prefix, _ := input.Peek(3); string(prefix) == "\uFEFF" {
		_, _ = input.Discard(3)
	}
	reader := csv.NewReader(input)
	reader.FieldsPerRecord = -1
	reader.ReuseRecord = true
	for {
		_, err := reader.Read()
		if err == nil {
			continue
		}
		if errors.Is(err, io.EOF) {
			return nil
		}
		var invalid *csv.ParseError
		if errors.As(err, &invalid) {
			return errors.Join(ErrInvalid, err)
		}
		return err
	}
}
