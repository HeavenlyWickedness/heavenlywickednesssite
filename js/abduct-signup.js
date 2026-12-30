(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("form[data-abduct-signup]").forEach(function (form) {
    if (form.closest(".abduct-copy-ghost")) return;
    var email = form.querySelector('input[name="email"]');
    var trap = form.querySelector('input[name="honeypot"]');
    var button = form.querySelector('button[type="submit"]');
    var error = form.querySelector(".form-error");
    var pending = false;

    function fail(message) {
      pending = false;
      button.disabled = false;
      form.removeAttribute("aria-busy");
      error.textContent = message;
      error.hidden = false;
    }
    function success() {
      pending = false;
      form.removeAttribute("aria-busy");
      if (!reduce) {
        button.classList.remove("is-hovering");
        button.classList.add("is-leaving");
        setTimeout(function () { form.classList.add("is-success"); }, 300);
      } else {
        form.classList.add("is-success");
      }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (pending || form.classList.contains("is-success")) return;
      error.hidden = true;
      error.textContent = "";
      var value = email.value.trim().toLowerCase();
      email.value = value;
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      var endpoint = form.getAttribute("data-endpoint") || "";
      if (!endpoint.startsWith("https://script.google.com/macros/s/") || !endpoint.endsWith("/exec")) {
        fail("Signups are temporarily unavailable. Please try again later.");
        return;
      }
      pending = true;
      button.disabled = true;
      form.setAttribute("aria-busy", "true");

      var controller = window.AbortController ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
      var networkMessage = "We couldn't confirm your signup. Please check your connection and try again.";

      fetch(endpoint, {
        method: "POST",
        // text/plain avoids a CORS preflight, which Apps Script does not handle.
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          email: value,
          source: "abductme",
          honeypot: trap ? trap.value : ""
        }),
        redirect: "follow",
        credentials: "omit",
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        if (!response.ok) throw new Error("Request failed");
        return response.json();
      }).then(function (result) {
        if (timer) clearTimeout(timer);
        if (result && result.ok === true) {
          success();
        } else if (result && result.error === "invalid_email") {
          fail("Please enter a valid email address.");
          email.focus();
        } else {
          fail("We couldn't save your signup. Please try again.");
        }
      }).catch(function () {
        if (timer) clearTimeout(timer);
        fail(networkMessage);
      });
    });
  });
})();
