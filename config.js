// 폰끼리 신호를 주고받는 공개 MQTT 중계 서버. 하나가 죽어도 되도록 두 곳을 같이 쓴다.
// 내용은 방 코드로 만든 키로 암호화해서 보낸다. 자기 서버가 있으면 여기만 바꾸면 된다.
window.BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
