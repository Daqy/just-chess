import { dismiss, useAlerts } from "@/stores/alert";
import { useDispatch, useSelector } from "react-redux";
import { Error, Success } from "@assets/alerts";
import { useState } from "react";

const themes = {
  error: "bg-red-100 text-red-400 border-red-400",
  success: "bg-green-100 text-green-400 border-green-400",
};

export type Themes = typeof themes;
type Icons<T> = { [P in keyof T]: unknown };

const icons: Icons<Themes> = {
  error: Error,
  success: Success,
};

export default function Alerts() {
  const dispatch = useDispatch();
  const alerts = useSelector(useAlerts);
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className={`fixed bottom-4 right-4 w-[400px]`}
      onMouseOver={() => setHovered(true)}
      onMouseOut={() => setHovered(false)}
    >
      {alerts.map((item, index) => {
        const Icon = icons[item.theme];
        if (index >= 10) {
          return;
        }

        setInterval(() => {
          dispatch(dismiss(item.key));
        }, 3000);
        return (
          <div
            key={item.key}
            className={`${themes[item.theme]} hover:cursor-pointer ${index > 0 ? "absolute w-full top-0 left-0" : "relative"} border-t-4 rounded-b px-4 py-3 shadow-md transition-all duration-50 ease-in`}
            style={{
              transform: !hovered
                ? `translate(0px, -${10 * index}px)`
                : `translate(0px, -${110 * index}%)`,
              zIndex: `${10 * (alerts.length - index + 1)}`,
            }}
            onClick={() => dispatch(dismiss(item.key))}
            role="alert"
          >
            <div className="flex">
              <div className="py-1">
                <Icon className={`fill-current h-6 w-6 mr-4 text-current`} />
              </div>
              <div>
                <p className="font-bold">{item.title}</p>
                <p className="text-sm">{item.description}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
