import { useRef } from "react";

export const useSocket = (URL: string, room: String) => {
  const socket = useRef<WebSocket | null>(null);
  const onMessageHandlers = useRef<Record<string, (...args: any) => any>>({});

  const connected = useRef(false);

  const connect = () => {
    socket.current = new WebSocket(location.origin + "/api" + URL);

    socket.current.onopen = ({ target: io }: any) => {
      io.send(
        JSON.stringify({
          type: "join-game",
          roomid: room,
        }),
      );

      connected.current = true;
    };

    socket.current.onclose = (event) => {
      connected.current = false;
      console.log("disconnected");
    };

    socket.current.onerror = (event) => {
      console.log("error");
    };

    socket.current.onmessage = (event: MessageEvent, ...args: any) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch (err) {
        data = event.data;
      }
      if (!onMessageHandlers.current[data.type]) return;

      onMessageHandlers.current[data.type](data, event, ...args);
    };
  };

  const emit = (type: string, data?: Record<string, unknown>, attempt = 10) => {
    let counter = 0;

    const emit_function = () => {
      if (connected.current) {
        socket.current?.send(
          JSON.stringify({
            type,
            data,
          }),
        );
      } else if (counter <= attempt) {
        loop();
        counter++;
      }
    };

    const loop = () => {
      setTimeout(emit_function, 1000);
    };

    emit_function();
  };

  const on = (message: string, cb: (...args: any) => any) => {
    onMessageHandlers.current[message] = cb;
  };

  return {
    $socket: socket,
    connected,
    connect,
    emit,
    on,
  };
};
