import { useEffect, useState } from "react";
import { checkFacebookLogin } from "../../api/loadFacebookUserInit/facebookSession";

export function FacebookSessionStatus() {
  const [status, setStatus] = useState("Đang kiểm tra...");

  useEffect(() => {
    checkFacebookLogin().then((result) => {
      setStatus(result.message);
    });
  }, []);

  return <div>{status}</div>;
}