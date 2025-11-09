"use client";

import { useEffect, useRef, useState } from "react";
import Matter from "matter-js";
import styles from "./page.module.css";

export default function Home() {
  const sceneRef = useRef(null);
  const ballRef = useRef(null);
  const mouseConstraintRef = useRef(null);
  const scoreLockRef = useRef(false);
  const prevBallYRef = useRef(0);
  const dimensionsRef = useRef({ width: 640, height: 520 });
  const resetBallFnRef = useRef(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    if (!sceneRef.current) {
      return;
    }

    const defaultWidth = 640;
    const defaultHeight = 520;
    const width =
      typeof window !== "undefined" ? window.innerWidth : defaultWidth;
    const height =
      typeof window !== "undefined" ? window.innerHeight : defaultHeight;

    dimensionsRef.current = { width, height };

    const {
      Bodies,
      Body,
      Composite,
      Engine,
      Events,
      Mouse,
      MouseConstraint,
      Render,
      Runner,
      World,
    } = Matter;

    const engine = Engine.create();
    engine.gravity.y = 1.05;

    const render = Render.create({
      element: sceneRef.current,
      engine,
      options: {
        width,
        height,
        background: "#e2e8f0",
        wireframes: false,
        pixelRatio: typeof window !== "undefined" ? window.devicePixelRatio : 1,
      },
    });

    const runner = Runner.create();
    Render.run(render);
    Runner.run(runner, engine);

    const ballRadius = Math.max(22, Math.min(width, height) * 0.035);

    const ball = Bodies.circle(width / 2, height * 0.7, ballRadius, {
      label: "ball",
      restitution: 0.62,
      friction: 0.02,
      frictionAir: 0.005,
      density: 0.002,
      render: {
        fillStyle: "#f97316",
        strokeStyle: "#fb923c",
        lineWidth: 3,
      },
      collisionFilter: {
        category: 0x0002,
      },
    });
    ballRef.current = ball;
    prevBallYRef.current = ball.position.y;

    const ground = Bodies.rectangle(width / 2, height + 30, width, 60, {
      isStatic: true,
      render: {
        fillStyle: "#cbd5f5",
      },
    });

    const leftWall = Bodies.rectangle(-30, height / 2, 60, height * 2, {
      isStatic: true,
      render: { fillStyle: "transparent" },
    });

    const rightWall = Bodies.rectangle(width + 30, height / 2, 60, height * 2, {
      isStatic: true,
      render: { fillStyle: "transparent" },
    });

    const ceiling = Bodies.rectangle(width / 2, -30, width, 60, {
      isStatic: true,
      render: { fillStyle: "transparent" },
    });

    const hoopX = width / 2;
    const hoopY = height / 3;
    const rimWidth = Math.min(180, width * 0.24);
    const rimThickness = Math.max(12, rimWidth * 0.08);

    const rimLeft = Bodies.rectangle(
      hoopX - rimWidth / 2,
      hoopY - rimThickness / 2,
      rimThickness,
      rimThickness * 2,
      {
        isStatic: true,
        chamfer: { radius: 4 },
        render: { fillStyle: "#ef4444" },
      }
    );

    const rimRight = Bodies.rectangle(
      hoopX + rimWidth / 2,
      hoopY - rimThickness / 2,
      rimThickness,
      rimThickness * 2,
      {
        isStatic: true,
        chamfer: { radius: 4 },
        render: { fillStyle: "#ef4444" },
      }
    );

    const sensor = Bodies.rectangle(
      hoopX,
      hoopY + rimThickness * 1.6,
      rimWidth - 24,
      10,
      {
        isStatic: true,
        isSensor: true,
        label: "score-sensor",
        render: { fillStyle: "rgba(59,130,246,0.18)" },
      }
    );

    const backboard = Bodies.rectangle(
      hoopX + rimWidth / 2 + 26,
      hoopY - 24,
      20,
      120,
      {
        isStatic: true,
        render: { fillStyle: "#1d4ed8" },
      }
    );

    Composite.add(engine.world, [
      ball,
      ground,
      leftWall,
      rightWall,
      rimLeft,
      rimRight,
      backboard,
      sensor,
      ceiling,
    ]);

    const mouse = Mouse.create(render.canvas);
    const mouseConstraint = MouseConstraint.create(engine, {
      mouse,
      constraint: {
        stiffness: 0.24,
        damping: 0.14,
        render: { visible: false },
      },
    });
    mouseConstraint.collisionFilter.mask = 0x0002;
    mouseConstraintRef.current = mouseConstraint;
    Composite.add(engine.world, mouseConstraint);
    render.mouse = mouse;

    render.canvas.style.width = "100%";
    render.canvas.style.height = "100%";

    const randomizeBackboard = () => {
      const { width: currentWidth, height: currentHeight } =
        dimensionsRef.current;
      const baseHorizontal = rimWidth / 2 + 40;
      const maxHorizontal = Math.min(
        currentWidth / 2 - 60,
        baseHorizontal + 160
      );
      const horizontalOffset =
        baseHorizontal +
        Math.random() * Math.max(0, maxHorizontal - baseHorizontal);
      const verticalRange = Math.min(currentHeight * 0.12, 80);
      const verticalOffset =
        (Math.random() - 0.5) * (verticalRange <= 0 ? 0 : verticalRange);
      const direction = Math.random() < 0.5 ? -1 : 1;

      const targetX = hoopX + direction * horizontalOffset;
      const targetY = hoopY + verticalOffset;
      const clampedX = Math.min(currentWidth - 40, Math.max(40, targetX));
      const clampedY = Math.min(currentHeight - 80, Math.max(60, targetY));

      Body.setPosition(backboard, {
        x: clampedX,
        y: clampedY,
      });
      Body.setAngle(backboard, 0);
    };

    const resetBall = ({ repositionBackboard = false } = {}) => {
      scoreLockRef.current = false;
      if (repositionBackboard) {
        randomizeBackboard();
      }
      const { width: currentWidth, height: currentHeight } =
        dimensionsRef.current;
      Body.setPosition(ball, {
        x: currentWidth / 2,
        y: currentHeight * 0.7,
      });
      Body.setVelocity(ball, { x: 0, y: 0 });
      Body.setAngularVelocity(ball, 0);
      Body.setAngle(ball, 0);
      prevBallYRef.current = ball.position.y + ball.circleRadius;
    };

    randomizeBackboard();
    resetBall({ repositionBackboard: false });
    resetBallFnRef.current = resetBall;

    const handleCollision = (event) => {
      const { pairs } = event;
      const isDragging = mouseConstraintRef.current?.body === ball;

      pairs.forEach(({ bodyA, bodyB }) => {
        const bodies = [bodyA, bodyB];
        const hasBall = bodies.some((body) => body.label === "ball");
        const hasSensor = bodies.some((body) => body.label === "score-sensor");

        if (hasBall && hasSensor && !scoreLockRef.current && !isDragging) {
          const sensorTop = sensor.bounds.min.y;
          const previousBottom =
            prevBallYRef.current ??
            (ball.positionPrev?.y ?? ball.position.y) + ball.circleRadius;
          const currentBottom = ball.position.y + ball.circleRadius;
          const isCrossingDownward =
            previousBottom <= sensorTop && currentBottom >= sensorTop;
          const isMovingDownward = ball.velocity.y >= -0.1;

          if (isCrossingDownward && isMovingDownward) {
            scoreLockRef.current = true;
            setScore((prev) => prev + 1);

            setTimeout(() => {
              resetBall({ repositionBackboard: true });
            }, 650);
          }
        }
      });
    };

    const handleBeforeUpdate = () => {
      prevBallYRef.current = ball.position.y + ball.circleRadius;
    };

    const handleAfterUpdate = () => {
      const { width: currentWidth, height: currentHeight } =
        dimensionsRef.current;
      if (
        ball.position.y > currentHeight + 160 ||
        Math.abs(ball.position.x - currentWidth / 2) > currentWidth
      ) {
        resetBall({ repositionBackboard: true });
      }
    };

    Events.on(engine, "collisionStart", handleCollision);
    Events.on(engine, "beforeUpdate", handleBeforeUpdate);
    Events.on(engine, "afterUpdate", handleAfterUpdate);

    return () => {
      Events.off(engine, "collisionStart", handleCollision);
      Events.off(engine, "beforeUpdate", handleBeforeUpdate);
      Events.off(engine, "afterUpdate", handleAfterUpdate);
      Render.stop(render);
      Runner.stop(runner);
      World.clear(engine.world, false);
      Engine.clear(engine);
      render.canvas.remove();
      render.textures = {};
    };
  }, []);

  const handleReset = () => {
    setScore(0);
    scoreLockRef.current = false;
    const resetBall = resetBallFnRef.current;
    if (resetBall) {
      resetBall({ repositionBackboard: true });
    } else {
      const ball = ballRef.current;
      if (ball) {
        const { width, height } = dimensionsRef.current;
        Matter.Body.setPosition(ball, {
          x: width / 2,
          y: height * 0.7,
        });
        Matter.Body.setVelocity(ball, { x: 0, y: 0 });
        Matter.Body.setAngularVelocity(ball, 0);
        Matter.Body.setAngle(ball, 0);
        prevBallYRef.current = ball.position.y + ball.circleRadius;
      }
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.score}>
        <span>Score</span>
        <strong>{score}</strong>
      </div>

      <p className={styles.instructions}>Basket throw the ball into the hoop</p>

      <button className={styles.resetButton} onClick={handleReset}>
        Reset
      </button>

      <div ref={sceneRef} className={styles.canvasContainer} />
    </div>
  );
}
