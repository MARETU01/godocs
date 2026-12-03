package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/MARETU01/godocs/internal/engine/onlyoffice"
	"github.com/MARETU01/godocs/internal/model"
	"github.com/MARETU01/godocs/internal/service"
	"github.com/gin-gonic/gin"
)

func (h Handler) Submit(c *gin.Context) {
	var req model.TaskRequest
	if !decode(c, &req) {
		return
	}
	route := c.FullPath()[len("/api/v1"):]
	if !h.FormatForRoute(route, req.Operation) {
		h.fail(c, service.ErrInvalid)
		return
	}
	task, err := h.Tasks.Submit(req)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("Location", "/api/v1/tasks/"+task.ID)
	c.JSON(202, task)
}

func (h Handler) ListTasks(c *gin.Context) {
	offset, limit, ok := pagination(c)
	if !ok {
		return
	}
	tasks, total := h.Tasks.List(offset, limit)
	c.JSON(200, gin.H{"items": tasks, "total": total})
}

func (h Handler) Task(c *gin.Context) {
	task, _, err := h.Tasks.Get(c.Param("id"))
	if err != nil {
		h.fail(c, err)
		return
	}
	c.JSON(200, task)
}

func (h Handler) Cancel(c *gin.Context) {
	if err := h.Tasks.Cancel(c.Param("id")); err != nil {
		h.fail(c, err)
		return
	}
	c.Status(202)
}

func (h Handler) Retry(c *gin.Context) {
	var req struct {
		Password string `json:"password"`
	}
	if !decode(c, &req) {
		return
	}
	if err := h.Tasks.Retry(c.Param("id"), req.Password); err != nil {
		h.fail(c, err)
		return
	}
	c.Status(202)
}

func (h Handler) Result(c *gin.Context) {
	task, f, err := h.Tasks.Result(c.Param("id"))
	if err != nil {
		h.fail(c, err)
		return
	}
	defer f.Close()
	sendFile(c, f, task.Name, taskMIME(task.Name), model.Version{ID: task.ID, Created: task.Updated}, false)
}

func (h Handler) Events(c *gin.Context) {
	id := c.Param("id")
	task, changed, err := h.Tasks.Get(id)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-store")
	c.Header("X-Accel-Buffering", "no")
	controller := http.NewResponseController(c.Writer)
	ticker := time.NewTicker(12 * time.Second)
	defer ticker.Stop()
	deadline := time.NewTimer(90 * time.Second)
	defer deadline.Stop()
	send := func(payload string) bool {
		_ = controller.SetWriteDeadline(time.Now().Add(8 * time.Second))
		_, err := io.WriteString(c.Writer, payload)
		return err == nil && controller.Flush() == nil
	}
	for {
		data, err := json.Marshal(task)
		if err != nil || !send(fmt.Sprintf("id: %d\nevent: task\ndata: %s\n\n", task.Updated.UnixNano(), data)) {
			return
		}
		if task.Status != model.Queued && task.Status != model.Running {
			return
		}
	refresh:
		for {
			select {
			case <-c.Request.Context().Done():
				return
			case <-deadline.C:
				return
			case <-ticker.C:
				if !send(": keepalive\n\n") {
					return
				}
			case <-changed:
				break refresh
			}
		}
		task, changed, err = h.Tasks.Get(id)
		if err != nil {
			return
		}
	}
}

func (h Handler) OfficeCallback(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 64<<10)
	var req onlyoffice.Callback
	if err := json.NewDecoder(c.Request.Body).Decode(&req); err != nil {
		c.JSON(400, gin.H{"error": 1})
		return
	}
	if err := h.Office.Handle(c.Request.Context(), c.Param("session"), c.Query("token"), c.GetHeader("Authorization"), req); err != nil {
		h.Log.Warn("editor callback rejected", "request_id", c.GetString("requestId"), "status", req.Status)
		status := http.StatusOK
		if errors.Is(err, service.ErrUnavailable) {
			status = http.StatusServiceUnavailable
		} else if errors.Is(err, service.ErrBusy) {
			status = http.StatusTooManyRequests
		}
		c.JSON(status, gin.H{"error": 1})
		return
	}
	h.Log.Debug("editor callback acknowledged", "request_id", c.GetString("requestId"), "status", req.Status)
	c.JSON(200, gin.H{"error": 0})
}
