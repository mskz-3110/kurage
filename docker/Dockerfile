FROM debian:bookworm-slim AS minimum

ARG WORKDIR

ENV LANG=ja_JP.UTF-8
ENV LC_ALL=ja_JP.UTF-8

RUN apt update \
  && apt install -y --no-install-recommends ca-certificates curl vim tmux libatomic1 locales \
  && sed -i '/^# ja_JP.UTF-8 UTF-8/s/^# //' /etc/locale.gen \
  && locale-gen \
  && rm -rf /var/lib/apt/lists/*

RUN printf 'set encoding=utf-8\nset fileencoding=utf-8\nset fileencodings=utf-8,ucs-bom,default,latin1\n' > /root/.vimrc \
  && printf '%s\n' "export PS1='\\u@\\h:\\w\\n# '" 'alias ll="ls -alF"' >> /root/.bashrc

WORKDIR ${WORKDIR}

FROM minimum AS develop

ARG TTYD_VER
ARG WORKDIR

ENV DEBIAN_FRONTEND=noninteractive
ENV PATH="/root/.local/share/mise/shims:${PATH}"
ENV VHS_NO_SANDBOX=true

RUN apt update \
  && apt install -y --no-install-recommends git git-lfs gnupg jq unzip zip \
  && git lfs install \
  && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /etc/apt/keyrings \
  && curl -fsSL https://repo.charm.sh/apt/gpg.key | gpg --dearmor -o /etc/apt/keyrings/charm.gpg \
  && echo "deb [signed-by=/etc/apt/keyrings/charm.gpg] https://repo.charm.sh/apt/ * *" > /etc/apt/sources.list.d/charm.list \
  && apt update \
  && apt install -y --no-install-recommends ffmpeg vhs \
  && curl -L https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -o chrome.deb \
  && apt install -y ./chrome.deb \
  && rm -f chrome.deb \
  && curl -fL https://github.com/tsl0922/ttyd/releases/download/${TTYD_VER}/ttyd.x86_64 -o /usr/local/bin/ttyd \
  && chmod a+x /usr/local/bin/ttyd \
  && rm -rf /var/lib/apt/lists/*

RUN apt update \
  && apt install -y extrepo \
  && extrepo enable mise \
  && apt update \
  && apt install -y mise

COPY package.json .envrc mise.toml pnpm-lock.yaml ./

RUN echo 'eval "$(mise activate bash)"' >> ~/.bashrc
RUN mkdir -p ~/.config/direnv \
  && printf '[whitelist]\nprefix = [\n  "%s"\n]\n' "${WORKDIR}" > ~/.config/direnv/direnv.toml \
  && echo 'eval "$(direnv hook bash)"' >> ~/.bashrc
RUN mise install
RUN pnpm run install:frozen
RUN git config --global --add safe.directory ${WORKDIR}

FROM minimum AS ssh

ARG SSH_AUTHORIZED_KEY

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssh-server passwd \
  && rm -rf /var/lib/apt/lists/* \
  && test -n "$SSH_AUTHORIZED_KEY" \
  && mkdir -p /run/sshd \
  && useradd --create-home --shell /bin/bash ssh-user \
  && usermod --password 'NP' ssh-user \
  && install -d -m 0700 -o ssh-user -g ssh-user /home/ssh-user/.ssh \
  && printf '%s\n' "$SSH_AUTHORIZED_KEY" > /home/ssh-user/.ssh/authorized_keys \
  && chown ssh-user:ssh-user /home/ssh-user/.ssh/authorized_keys \
  && chmod 0600 /home/ssh-user/.ssh/authorized_keys \
  && printf '%s\n' \
    'Port 2222' \
    'ListenAddress 0.0.0.0' \
    'PermitRootLogin no' \
    'LogLevel VERBOSE' \
    'PubkeyAuthentication yes' \
    'PasswordAuthentication no' \
    'KbdInteractiveAuthentication no' \
    'UsePAM no' \
    'AllowUsers ssh-user' \
    'PidFile /run/sshd.pid' \
    > /etc/ssh/sshd_config

COPY docker/ssh-entrypoint.sh /usr/local/bin/ssh-entrypoint
RUN chmod 0755 /usr/local/bin/ssh-entrypoint

EXPOSE 2222
ENTRYPOINT ["/usr/local/bin/ssh-entrypoint"]
