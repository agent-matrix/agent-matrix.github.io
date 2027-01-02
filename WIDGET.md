# Ask Matrix AI

This widget expects the isolated widget_server service from agent-matrix/matrix-ai. The direct Space origin in docs/index.html is the intended deployment target. Confirm it runs the public chat image and responds on /ready before merging. Only switch the data-api attribute to a verified HTTPS origin. Never put credentials on GitHub Pages.

The page sends only the current question and a random in-memory session ID when the visitor asks. New chat aborts the active request and resets the ID. Text from the model is provisional until the final response. Only approved GitHub README links become clickable. Answers may contain mistakes. A link validates provenance, not factual accuracy.

For local review start the backend with WIDGET_ORIGIN=http://localhost:8000, use http://localhost:7860 as data-api locally and serve docs via python -m http.server 8000 --directory docs. Test a cited answer, a no-result query and a disconnected server. The CI browser test intercepts the chat endpoint on mobile and desktop. To disable the widget remove its script tag from docs/index.html.
