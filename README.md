# 뻥카 한 판

속이거나, 들키거나. 둘이 하는 블러핑 카드 게임이에요.

- `docs/`: 웹에 올라가는 앱
- `game/index.html`: 게임 본체
- `game/app/src/`: 설치와 두 휴대폰 연결, 앱을 만드는 스크립트

두 휴대폰은 공개 MQTT 중계 서버 세 곳으로 이어지고, 내용은 초대 코드로 암호화돼요. 연결에는 [MQTT.js](https://github.com/mqttjs/MQTT.js)(MIT)를 써요.
