package engine

import "testing"

func TestOfficeSocketName(t *testing.T) {
	got := officeSocketName("file:///work/profile", 10001)
	const want = "OSL_PIPE_10001_SingleOfficeIPC_5186c53191e6a33ca9dfb63835f6b6a"
	if got != want {
		t.Fatalf("socket name %q, want %q", got, want)
	}
}
