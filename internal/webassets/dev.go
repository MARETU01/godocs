//go:build !embedweb

package webassets

import "io/fs"

func Assets() fs.FS { return nil }
